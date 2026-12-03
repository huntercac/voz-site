/* ===== 1. Dados e estado da aplicação ===== */

// As respostas ficam nesta lista durante a entrevista.
const questions = [
  { title: "Como você descreveria a personalidade da sua marca?", help: "Pense em características humanas que representam a marca.", placeholder: "Ex.: próxima, inovadora, confiável e bem-humorada..." },
  { title: "Quem é o público que a marca deseja alcançar?", help: "Descreva as pessoas para quem a marca se comunica.", placeholder: "Ex.: pequenos empreendedores, jovens adultos..." },
  { title: "Quais são os principais valores da marca?", help: "Liste princípios que orientam decisões e comunicação.", placeholder: "Ex.: transparência, simplicidade, inovação..." },
  { title: "Como deve ser o tom de voz?", help: "Pense na sensação que a comunicação deve transmitir.", placeholder: "Ex.: acolhedor, confiante, inspirador..." },
  { title: "Qual estilo de comunicação combina com a marca?", help: "Considere formalidade, ritmo e nível de proximidade.", placeholder: "Ex.: direto, conversacional e objetivo..." },
  { title: "Que tipo de linguagem a marca prefere?", help: "Indique o nível de simplicidade e formalidade.", placeholder: "Ex.: linguagem simples, sem termos técnicos..." },
  { title: "Há palavras ou expressões que devem aparecer?", help: "Inclua termos recorrentes, slogans ou expressões próprias.", placeholder: "Ex.: juntos, facilitar, transformar..." },
  { title: "Quais palavras ou abordagens devem ser evitadas?", help: "Registre termos, clichês ou estilos que não representam a marca.", placeholder: "Ex.: jargões, exageros, promessas absolutas..." },
  { title: "Como a marca deve se posicionar diante do público?", help: "Descreva o papel que deseja ocupar na relação.", placeholder: "Ex.: especialista acessível, parceira, facilitadora..." },
  { title: "O que torna a comunicação da marca única?", help: "Resuma o principal diferencial que deve aparecer nos textos.", placeholder: "Ex.: traduzimos assuntos complexos de forma simples..." }
];

let answers = Array(questions.length).fill("");
let questionIndex = 0;
let profile = null;
let operation = "create";
let currentResult = "";
let isEditingResult = false;
let currentPage = "welcome";

// Limpa qualquer perfil anterior e mantém os dados apenas na sessão atual.
try { localStorage.removeItem("voz-perfil-escrita-v1"); } catch (error) {}

function saveProfile(data) {
  profile = data;
}

/* ===== 2. Elementos compartilhados da interface ===== */

function sidebar(active) {
  return `
    <aside class="sidebar">
      <div class="brand"><span class="brand-mark">V</span> voz.</div>
      <div class="nav-label">Workspace</div>
      <nav class="nav" aria-label="Navegação principal">
        <button class="${active === "workspace" ? "active" : ""}" onclick="navigate('workspace')"><span class="nav-icon">✦</span> Criar Textos</button>
        <button class="${active === "profile" ? "active" : ""}" onclick="navigate('profile')"><span class="nav-icon">◉</span> Meu Perfil</button>
        <button class="${active === "help" ? "active" : ""}" onclick="navigate('help')"><span class="nav-icon">?</span> Ajuda</button>
      </nav>
      <div class="sidebar-bottom">
        <nav class="nav"><button onclick="navigate('profile')"><span class="nav-icon">⚙</span> Configurações</button></nav>
        <p class="sidebar-note">Seu espaço de escrita, alinhado à identidade da sua marca.</p>
      </div>
    </aside>`;
}

function layout(content, active, title) {
  document.getElementById("app").innerHTML = `
    <div class="app-shell">
      ${sidebar(active)}
      <main class="main">
        <header class="topbar">
          <div><div class="eyebrow">Assistente de escrita</div><h1 class="page-title">${title}</h1></div>
          <div class="top-meta">${profile ? "● Perfil de escrita ativo" : "Configuração inicial"}</div>
        </header>
        ${content}
      </main>
    </div>`;
}

function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.add("hidden"), 2600);
}

function navigate(page) {
  if (!profile && page !== "help") {
    toast("Configure seu perfil de escrita para continuar.");
    renderWelcome();
    return;
  }
  currentPage = page;
  if (page === "workspace") renderWorkspace();
  if (page === "profile") renderProfile();
  if (page === "help") renderHelp();
}

/* ===== 3. Onboarding: entrevista de identidade verbal ===== */

function renderWelcome() {
  currentPage = "welcome";
  document.getElementById("app").innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">V</span> voz.</div>
        <div class="nav-label">Comece por aqui</div>
        <p class="sidebar-note" style="display:block">Vamos conhecer a identidade da sua marca para criar textos mais consistentes.</p>
      </aside>
      <main class="main">
        <div class="interview-card card">
          <div style="text-align:center"><span class="eyebrow">Configuração inicial · aproximadamente 5 minutos</span></div>
          <div class="empty-icon" style="margin-top:24px">✎</div>
          <h1 style="text-align:center;font-size:27px;letter-spacing:-.04em;margin:0 0 10px">Vamos encontrar a voz da sua marca.</h1>
          <p class="muted" style="text-align:center;line-height:1.6;max-width:480px;margin:0 auto 24px">Responda a 10 perguntas. Com suas respostas, vamos montar um perfil de escrita para orientar os textos criados nesta ferramenta.</p>
          <div class="notice">Você poderá revisar e ajustar o perfil antes de salvá-lo. Esta demonstração sempre inicia do zero ao recarregar a página.</div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:24px">
            <button class="btn primary" onclick="startInterview()">Configurar identidade verbal →</button>
            <button class="btn" onclick="skipVoiceSetup()">Pular e usar tom sério para advogados</button>
          </div>
        </div>
      </main>
    </div>`;
}

function startInterview() { questionIndex = 0; renderQuestion(); }

function skipVoiceSetup() {
  saveProfile({
    personality: "Séria, profissional, confiável e responsável.",
    audience: "Clientes e potenciais clientes de um escritório de advocacia, com diferentes níveis de familiaridade com o Direito.",
    values: "Ética, precisão, confidencialidade, transparência e responsabilidade.",
    tone: "Sério, formal, claro e respeitoso, sem ser frio ou alarmista.",
    style: "Objetivo, estruturado, conciso e fundamentado; explicar termos jurídicos quando necessário.",
    language: "Português formal, correto e acessível; usar terminologia jurídica com precisão.",
    preferred: "Orientações claras, explicações contextualizadas e próximos passos quando essas informações forem fornecidas pelo usuário.",
    avoid: "Promessas de resultado, afirmações jurídicas sem base no contexto, exageros, informalidade excessiva e exposição de dados confidenciais.",
    positioning: "Advogado especialista e confiável que esclarece possibilidades e limitações sem substituir a análise individual do caso.",
    difference: "Combina rigor jurídico e linguagem compreensível, sem inventar leis, fatos, citações ou garantias."
  });
  renderWorkspace();
  toast("Perfil jurídico padrão aplicado.");
}

function handleAnswerKeydown(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    nextQuestion();
  }
}

function renderQuestion() {
  currentPage = "interview";
  const q = questions[questionIndex];
  const progress = ((questionIndex + 1) / questions.length) * 100;
  document.getElementById("app").innerHTML = `
    <div class="app-shell">
      <aside class="sidebar"><div class="brand"><span class="brand-mark">V</span> voz.</div><div class="nav-label">Configuração</div><p class="sidebar-note" style="display:block">Entrevista de identidade verbal</p></aside>
      <main class="main">
        <div class="interview-card card">
          <div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><span class="eyebrow">Identidade verbal</span><span class="question-number">${questionIndex + 1} de ${questions.length}</span></div>
          <div class="progress-line"><div class="progress-fill" style="width:${progress}%"></div></div>
          <div class="question-title">${q.title}</div>
          <p class="question-help">${q.help}</p>
          <textarea id="answerInput" class="interview-input" placeholder="${q.placeholder}" onkeydown="handleAnswerKeydown(event)">${escapeHTML(answers[questionIndex])}</textarea>
          <div class="interview-actions">
            <button class="btn" onclick="previousQuestion()" ${questionIndex === 0 ? "disabled" : ""}>← Voltar</button>
            <span class="muted" style="font-size:11px">Enter para avançar · Shift + Enter para nova linha</span>
            <button class="btn primary" onclick="nextQuestion()">${questionIndex === questions.length - 1 ? "Concluir entrevista" : "Próxima pergunta →"}</button>
          </div>
        </div>
      </main>
    </div>`;
  const input = document.getElementById("answerInput");
  if (input) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
}

function storeCurrentAnswer() {
  answers[questionIndex] = document.getElementById("answerInput").value.trim();
}
function nextQuestion() {
  storeCurrentAnswer();
  if (!answers[questionIndex]) { toast("Preencha sua resposta para continuar."); return; }
  if (questionIndex < questions.length - 1) { questionIndex++; renderQuestion(); }
  else renderProfileReview();
}
function previousQuestion() {
  storeCurrentAnswer();
  if (questionIndex > 0) { questionIndex--; renderQuestion(); }
}

// Organiza as respostas em campos que serão usados como perfil de referência.
function buildProfile() {
  const values = answers.map((answer, i) => answer || "Não especificado");
  return {
    personality: values[0], audience: values[1], values: values[2],
    tone: values[3], style: values[4], language: values[5],
    preferred: values[6], avoid: values[7], positioning: values[8], difference: values[9]
  };
}

function renderProfileReview() {
  const draft = buildProfile();
  const rows = [
    ["Personalidade da marca", draft.personality], ["Público-alvo", draft.audience],
    ["Valores", draft.values], ["Tom de voz", draft.tone], ["Estilo de comunicação", draft.style],
    ["Preferências de linguagem", draft.language], ["Vocabulário preferido", draft.preferred],
    ["Evitar", draft.avoid], ["Posicionamento", draft.positioning], ["Diferencial", draft.difference]
  ];
  document.getElementById("app").innerHTML = `
    <div class="app-shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">V</span> voz.</div><div class="nav-label">Revisão</div><p class="sidebar-note" style="display:block">Confira as informações antes de salvar.</p></aside>
    <main class="main"><div class="content-card card" style="margin:25px auto">
      <div class="eyebrow">Etapa final · revisão</div><h1 class="page-title" style="margin-top:8px">Seu perfil de escrita está pronto.</h1>
      <p class="panel-sub">Confira o resumo abaixo. Se necessário, volte à entrevista para corrigir suas respostas.</p>
      <div class="review-list">${rows.map(([label,value]) => `<div class="review-row"><strong>${label}</strong><span>${escapeHTML(value)}</span></div>`).join("")}</div>
      <div class="profile-actions"><button class="btn" onclick="questionIndex=9;renderQuestion()">← Ajustar respostas</button><button class="btn primary" onclick="approveProfile()">Confirmar e salvar perfil</button></div>
    </div></main></div>`;
}

function approveProfile() {
  saveProfile(buildProfile());
  toast("Perfil salvo com sucesso!");
  renderWorkspace();
}

/* ===== 4. Workspace de criação e adaptação ===== */

function renderWorkspace() {
  currentPage = "workspace";
  const content = `
    <section class="workspace">
      <div class="panel card">
        <div class="panel-head"><div><h2>Crie ou adapte seus textos</h2><p class="panel-sub">Descreva o que precisa. Seu perfil de escrita será usado como referência.</p></div><span class="profile-chip">● Perfil ativo</span></div>
        <div class="segmented">
          <button id="createTab" class="${operation === "create" ? "active" : ""}" onclick="setOperation('create')">✦ Criar novo texto</button>
          <button id="adaptTab" class="${operation === "adapt" ? "active" : ""}" onclick="setOperation('adapt')">↗ Adaptar existente</button>
        </div>
        <label class="field-label" for="promptInput">${operation === "create" ? "O que você deseja criar?" : "Texto original e orientação"}</label>
        <div class="input-wrap">
          <textarea id="promptInput" maxlength="3000" placeholder="${operation === "create" ? "Ex.: Crie um post para LinkedIn apresentando um novo serviço..." : "Cole o texto original e descreva como deseja adaptá-lo..."}" oninput="updateGenerateButton()"></textarea>
          <span class="counter" id="inputCounter">0/3000</span>
        </div>
        <p class="helper">${operation === "create" ? "Inclua o formato, o assunto e as informações que precisam aparecer no texto." : "Informe o conteúdo original e o que deve mudar, preservando a mensagem principal."}</p>
        <button id="generateButton" class="btn primary generate" onclick="generateText()" disabled>✦ Gerar texto</button>
        <p class="helper" style="margin-bottom:0">Dica: quanto mais contexto você fornecer, mais útil será o resultado.</p>
      </div>
      <div class="panel card result-panel">
        <div class="panel-head"><div><h2>Resultado</h2><p class="panel-sub">O conteúdo gerado aparecerá aqui.</p></div><div class="result-actions" id="resultActions"></div></div>
        <div class="result-body" id="resultBody">
          <div class="empty-state"><div><div class="empty-icon">▤</div><strong>Seu texto aparecerá aqui</strong><span>Preencha o campo ao lado e selecione “Gerar texto”.</span></div></div>
        </div>
      </div>
    </section>`;
  layout(content, "workspace", "Criar ou adaptar textos");
  updateGenerateButton();
  if (currentResult) showResult(currentResult);
}

function setOperation(next) {
  // Ao trocar de operação, limpamos a entrada para evitar misturar instruções.
  operation = next;
  currentResult = "";
  renderWorkspace();
}

function updateGenerateButton() {
  const field = document.getElementById("promptInput");
  if (!field) return;
  const value = field.value;
  document.getElementById("inputCounter").textContent = `${value.length}/3000`;
  document.getElementById("generateButton").disabled = value.trim().length === 0;
}

// Chama a Netlify Function (/.netlify/functions/chat), que fala com o Gemini.
// A chave da API fica apenas no servidor; o navegador nunca a vê.
async function generateText() {
  const prompt = document.getElementById("promptInput").value.trim();
  if (!prompt) return;

  const resultBody = document.getElementById("resultBody");
  const generateButton = document.getElementById("generateButton");
  document.getElementById("resultActions").innerHTML = "";

  // Estado de carregamento.
  resultBody.innerHTML = `<div class="loading"><span class="spinner"></span> Preparando uma versão alinhada à sua marca...</div>`;
  generateButton.disabled = true;

  try {
    const response = await fetch("/.netlify/functions/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, operation, profile })
    });

    const raw = await response.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch (error) { data = {}; }

    if (!response.ok) {
      // Loga o detalhe no console para facilitar o diagnóstico.
      if (data.detail) console.error("[chat] detalhe do servidor:", data.detail);
      else if (!data.error) console.error("[chat] resposta do servidor:", raw.slice(0, 500));
      throw new Error(data.error || `Falha ao gerar o texto (${response.status}).`);
    }
    if (!data.result) {
      throw new Error("A IA não retornou nenhum texto. Tente novamente.");
    }

    currentResult = data.result;
    isEditingResult = false;
    showResult(currentResult);
  } catch (error) {
    showError(error.message || "Não foi possível gerar o texto agora. Tente novamente.");
  } finally {
    const button = document.getElementById("generateButton");
    if (button) button.disabled = false;
  }
}

// Exibe uma mensagem de erro clara na área de resultado.
function showError(message) {
  const body = document.getElementById("resultBody");
  const actions = document.getElementById("resultActions");
  if (!body) return;
  if (actions) actions.innerHTML = "";
  body.innerHTML = `<div class="empty-state"><div><div class="empty-icon">⚠</div><strong>Não foi possível gerar o texto</strong><span>${escapeHTML(message)}</span></div></div>`;
}

function showResult(text) {
  const body = document.getElementById("resultBody");
  const actions = document.getElementById("resultActions");
  if (!body || !actions) return;
  actions.innerHTML = `<button class="btn small" onclick="copyResult()">▢ Copiar</button><button class="btn small" onclick="toggleResultEdit()">${isEditingResult ? "Salvar edição" : "✎ Editar"}</button><button class="btn small" onclick="generateAnother()">↻ Nova versão</button>`;
  if (isEditingResult) {
    body.innerHTML = `<textarea id="resultEditor" class="result-text">${escapeHTML(text)}</textarea><div class="result-footer"><span class="muted">Você pode editar livremente o conteúdo.</span><span class="status">Edição ativa</span></div>`;
  } else {
    body.innerHTML = `<div class="result-text" id="resultText">${escapeHTML(text)}</div><div class="result-footer"><span class="status">✓ Texto pronto</span><span class="muted">Revise antes de publicar.</span></div>`;
  }
}

function toggleResultEdit() {
  if (!isEditingResult) {
    isEditingResult = true;
    showResult(currentResult);
  } else {
    currentResult = document.getElementById("resultEditor").value;
    isEditingResult = false;
    showResult(currentResult);
    toast("Edição salva nesta sessão.");
  }
}

async function copyResult() {
  try {
    await navigator.clipboard.writeText(currentResult);
    toast("Texto copiado.");
  } catch (error) {
    // Alternativa para navegadores que não permitem Clipboard API.
    const temp = document.createElement("textarea");
    temp.value = currentResult; document.body.appendChild(temp);
    temp.select(); document.execCommand("copy"); temp.remove();
    toast("Texto copiado.");
  }
}

function generateAnother() {
  const prompt = document.getElementById("promptInput")?.value.trim();
  if (prompt) generateText();
  else toast("Insira uma solicitação para gerar outra versão.");
}

/* ===== 5. Visualização e edição do perfil ===== */

function renderProfile() {
  currentPage = "profile";
  const fields = [
    ["personality","Personalidade da marca"], ["audience","Público-alvo"],
    ["values","Valores"], ["tone","Tom de voz"], ["style","Estilo de comunicação"],
    ["language","Preferências de linguagem"], ["preferred","Vocabulário preferido"],
    ["avoid","Termos e abordagens a evitar"], ["positioning","Posicionamento"], ["difference","Diferencial"]
  ];
  const content = `<div class="content-card card">
    <div class="panel-head"><div><h2>Meu perfil de escrita</h2><p class="panel-sub">Estas informações orientam as sugestões de texto da ferramenta.</p></div><span class="profile-chip">● Ativo nesta sessão</span></div>
    <div class="profile-grid">${fields.map(([key,label]) => `<div class="profile-item"><label for="profile-${key}">${label}</label><textarea id="profile-${key}">${escapeHTML(profile[key] || "")}</textarea></div>`).join("")}</div>
    <div class="notice">As alterações serão usadas nas próximas gerações durante esta sessão.</div>
    <div class="profile-actions"><button class="btn" onclick="renderWorkspace()">Cancelar</button><button class="btn primary" onclick="saveEditedProfile()">Salvar alterações</button></div>
  </div>`;
  layout(content, "profile", "Meu perfil de escrita");
}

function saveEditedProfile() {
  const keys = ["personality","audience","values","tone","style","language","preferred","avoid","positioning","difference"];
  const updated = {};
  keys.forEach(key => updated[key] = document.getElementById(`profile-${key}`).value.trim());
  saveProfile(updated);
  toast("Perfil atualizado.");
  renderProfile();
}

/* ===== 6. Ajuda e funções utilitárias ===== */

function renderHelp() {
  const content = `<div class="content-card card">
    <h2>Como usar o Voz</h2>
    <p class="panel-sub">Um guia rápido para começar.</p>
    <div class="help-list">
      <div><strong>1. Configure sua identidade verbal</strong><span class="muted">Responda à entrevista para criar um perfil que represente a comunicação da sua marca.</span></div>
      <div><strong>2. Escolha uma operação</strong><span class="muted">Crie um texto a partir de uma instrução ou adapte um conteúdo que já existe.</span></div>
      <div><strong>3. Revise o resultado</strong><span class="muted">Edite, copie ou solicite uma nova versão. Sempre revise antes de publicar.</span></div>
    </div>
    <p class="notice" style="margin-top:18px">Os textos são gerados por IA (Gemini) por meio de uma função segura no servidor. A chave da API fica apenas no backend e nunca é exposta no navegador.</p>
  </div>`;
  layout(content, "help", "Ajuda");
}

// Evita que respostas do usuário sejam interpretadas como HTML.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
  })[char]);
}

/* ===== 7. Inicialização ===== */

// Inicia sempre na tela inicial de onboarding.
renderWelcome();
