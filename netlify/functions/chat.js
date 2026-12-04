// Netlify Function: /.netlify/functions/chat
// Recebe { prompt, operation, profile } do front-end e devolve { result } com o
// texto gerado pelo Gemini. A chave da API é lida de process.env.Gemini_API_Key
// e nunca é exposta ao navegador (fica apenas no servidor/Netlify).

import dns from "node:dns";

// Em algumas redes (o caso é relatado no Brasil) a resolução prefere IPv6 e a
// conexão trava; forçar IPv4 evita esse travamento.
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ambiente sem suporte: segue com o padrão.
}

// Modelos tentados em ordem. O primeiro pode ser sobrescrito pela variável de
// ambiente GEMINI_MODEL; os demais servem de reserva quando o principal está
// indisponível (404 = inexistente, 503/429 = sem acesso ou sobrecarregado).
// O gemini-3.5-flash-lite vem antes por responder com raciocínio mínimo, o que
// cabe no limite de ~10s do Netlify; o gemini-3.8-flash "pensa" e costuma estourar.
// gemini-2.5-flash e gemini-2.5-pro ficaram de fora: desde 01/12/2026 a Google
// os redireciona para modelos da família 3.x, então não reduzem a congestão.
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
].filter((model, index, list) => Boolean(model) && list.indexOf(model) === index);

// Orçamento total da função (o Netlify corta a Function por volta de 10s).
const REQUEST_TIMEOUT_MS = 8500;
// Limite por tentativa, para caber mais de uma tentativa dentro do orçamento.
const ATTEMPT_TIMEOUT_MS = 4500;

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

// Extrai o texto final da resposta, considerando as duas APIs possíveis.
function extractText(api, data) {
  if (api === "interactions") {
    // A Interactions API devolve "steps"; só os "model_output" têm o texto final.
    const steps = Array.isArray(data?.steps) ? data.steps : [];
    return steps
      .filter((step) => step?.type === "model_output")
      .flatMap((step) => (Array.isArray(step?.content) ? step.content : []))
      .map((part) => (part?.type === "text" ? part.text || "" : ""))
      .join("")
      .trim();
  }
  return (data?.candidates?.[0]?.content?.parts || [])
    .map((part) => part?.text || "")
    .join("")
    .trim();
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

  // Para cada modelo, tenta primeiro a API clássica (generateContent, que já provou
  // responder rápido) e depois a nova (Interactions, recomendada pelo Google).
  // Ambas usam a mesma chave e o mesmo guia de redação.
  const candidates = GEMINI_MODELS.flatMap((model) => [
    { api: "generateContent", model },
    { api: "interactions", model },
  ]);

  const keyParam = `key=${encodeURIComponent(apiKey)}`;
  const startedAt = Date.now();
  const attempts = [];

  try {
    for (const candidate of candidates) {
      const remaining = REQUEST_TIMEOUT_MS - (Date.now() - startedAt);
      if (remaining <= 1000) break;

      // Aborta cada tentativa antes do timeout do Netlify (10s).
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        Math.min(ATTEMPT_TIMEOUT_MS, remaining)
      );

      const request =
        candidate.api === "interactions"
          ? {
              url: `https://generativelanguage.googleapis.com/v1beta/interactions?${keyParam}`,
              body: {
                model: candidate.model,
                input: `${systemInstruction}\n\nSolicitação do usuário:\n${prompt}`,
              },
            }
          : {
              url: `https://generativelanguage.googleapis.com/v1beta/models/${candidate.model}:generateContent?${keyParam}`,
              body: {
                systemInstruction: { parts: [{ text: systemInstruction }] },
                contents: [{ role: "user", parts: [{ text: prompt }] }],
              },
            };

      const rotulo = `${candidate.api}/${candidate.model}`;
      let response;
      try {
        response = await fetch(request.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request.body),
          signal: controller.signal,
        });
      } catch (error) {
        if (!error || error.name !== "AbortError") throw error;
        attempts.push(`${rotulo}: tempo esgotado`);
        continue;
      } finally {
        clearTimeout(timeoutId);
      }

      if (response.ok) {
        const text = extractText(candidate.api, await response.json());
        if (text) return jsonResponse({ result: text });
        attempts.push(`${rotulo}: resposta sem texto`);
        continue;
      }

      const detail = await response.text();
      attempts.push(`${rotulo}: ${response.status}`);
      console.error("Erro da API do Gemini:", rotulo, response.status, detail);

      // 404 = inexistente; 503/429 = indisponível agora → tenta o próximo.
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
        detail: `Tentativas → ${attempts.join(" | ") || "nenhuma tentativa executada"}`,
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
