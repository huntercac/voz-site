// Netlify Function: /.netlify/functions/chat
// Recebe { prompt, operation, profile } do front-end e devolve { result } com o
// texto gerado pelo Gemini. A chave da API é lida de process.env.Gemini_API_Key
// e nunca é exposta ao navegador (fica apenas no servidor/Netlify).

// Modelos tentados em ordem. O primeiro pode ser sobrescrito pela variável de
// ambiente GEMINI_MODEL; os demais servem de reserva quando o principal está
// indisponível (404 = inexistente, 503/429 = sem acesso ou sobrecarregado).
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.8-flash",
  "gemini-2.5-flash",
  "gemini-flash-latest",
].filter((model, index, list) => Boolean(model) && list.indexOf(model) === index);

// Orçamento total da função (o Netlify corta a Function por volta de 10s).
const REQUEST_TIMEOUT_MS = 8000;
// Limite por tentativa, para caber mais de um modelo dentro do orçamento.
const ATTEMPT_TIMEOUT_MS = 5000;

// Rótulos usados para montar o guia de redação a partir do perfil do usuário.
const PROFILE_LABELS = {
  personality: "Personalidade da marca",
  audience: "Público-alvo",
  values: "Valores",
  tone: "Tom de voz",
  style: "Estilo de comunicação",
  language: "Preferências de linguagem",
  preferred: "Vocabulário preferido",
  avoid: "Termos e abordagens a evitar",
  positioning: "Posicionamento",
  difference: "Diferencial",
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

// Monta as instruções do sistema (o "guia de redação" pré-configurado no perfil).
function buildSystemInstruction(profile, operation) {
  const lines = [
    "Você é um assistente de redação que escreve em português do Brasil.",
    operation === "adapt"
      ? "Sua tarefa é adaptar o texto original fornecido, preservando a mensagem principal e aplicando o guia de redação abaixo."
      : "Sua tarefa é criar um novo texto a partir da solicitação do usuário, seguindo o guia de redação abaixo.",
    "Responda apenas com o texto final, sem explicações, títulos, comentários ou aspas de citação.",
    "",
    "GUIA DE REDAÇÃO (perfil da marca):",
  ];

  if (profile && typeof profile === "object") {
    for (const [key, label] of Object.entries(PROFILE_LABELS)) {
      const value = typeof profile[key] === "string" ? profile[key].trim() : "";
      if (value) lines.push(`- ${label}: ${value}`);
    }
  }

  if (lines[lines.length - 1] === "GUIA DE REDAÇÃO (perfil da marca):") {
    lines.push("- Sem preferências específicas informadas.");
  }

  return lines.join("\n");
}

export default async function handler(req) {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  const apiKey = process.env.Gemini_API_Key;
  if (!apiKey) {
    return jsonResponse(
      { error: "Serviço indisponível: a chave da API do Gemini não está configurada no servidor." },
      500
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Corpo da requisição inválido." }, 400);
  }

  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return jsonResponse({ error: "Nenhum texto foi informado." }, 400);
  }

  const operation = body?.operation === "adapt" ? "adapt" : "create";
  const systemInstruction = buildSystemInstruction(body?.profile, operation);

  const geminiPayload = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.8 },
  };

  const startedAt = Date.now();
  const attempts = [];

  try {
    for (const model of GEMINI_MODELS) {
      const remaining = REQUEST_TIMEOUT_MS - (Date.now() - startedAt);
      if (remaining <= 1000) break;

      // Aborta cada tentativa antes do timeout do Netlify (10s).
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        Math.min(ATTEMPT_TIMEOUT_MS, remaining)
      );

      let response;
      try {
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(geminiPayload),
            signal: controller.signal,
          }
        );
      } catch (error) {
        if (!error || error.name !== "AbortError") throw error;
        attempts.push(`${model}: tempo esgotado`);
        continue;
      } finally {
        clearTimeout(timeoutId);
      }

      if (response.ok) {
        const data = await response.json();
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .map((part) => part?.text || "")
          .join("")
          .trim();

        if (!text) {
          return jsonResponse(
            { error: "A IA não retornou nenhum texto. Tente reformular a solicitação." },
            502
          );
        }

        return jsonResponse({ result: text });
      }

      const detail = await response.text();
      attempts.push(`${model}: ${response.status}`);
      console.error("Erro da API do Gemini:", model, response.status, detail);

      // 404 = modelo inexistente; 503/429 = indisponível agora → tenta o próximo.
      if ([404, 503, 429].includes(response.status)) continue;

      return jsonResponse(
        {
          error: `A API do Gemini retornou um erro (${response.status}).`,
          detail: detail.slice(0, 500),
        },
        502
      );
    }

    return jsonResponse(
      {
        error: "Nenhum modelo do Gemini respondeu. Tente novamente em alguns instantes.",
        detail: `Modelos tentados → ${attempts.join(" | ") || "nenhuma tentativa executada"}`,
      },
      502
    );
  } catch (error) {
    if (error && error.name === "AbortError") {
      return jsonResponse(
        { error: "A geração demorou demais para responder. Tente novamente." },
        504
      );
    }
    console.error("Falha ao chamar a API do Gemini:", error);
    return jsonResponse({ error: "Não foi possível contatar a API do Gemini." }, 502);
  }
}
