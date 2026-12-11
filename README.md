# VOZ

Assistente de escrita que cria e adapta textos a partir da identidade verbal de cada marca. O utilizador responde a uma entrevista curta, que gera um "guia de voz", e depois pede textos que já saem alinhados com esse tom. Serve quem escreve em nome de uma marca e quer manter a comunicação consistente sem recomeçar de zero de cada vez.

**Ver online:** https://voz-site.netlify.app/

## Pitch e motion

- Pitch (30 s): [a preencher]
- Motion da app: [a preencher]

## O problema

Manter uma voz de marca coerente ao longo de muitos textos é lento e fácil de perder. Cada texto novo parte do zero e a IA genérica não conhece o tom, o público nem as palavras que a marca quer (ou não quer) usar.

## Como funciona (input → IA → output, em 3 passos)

1. **Guia de voz** — o utilizador responde a 10 perguntas (personalidade, público, valores, tom, estilo, linguagem, vocabulário, posicionamento e diferencial). O resultado é um perfil de escrita revisto e guardado, ou um perfil padrão para quem quer começar depressa.
2. **Pedido** — escolhe **Criar novo texto** (descreve o que precisa) ou **Adaptar existente** (cola o texto e o que deve mudar).
3. **Resultado** — o servidor junta o pedido ao guia de voz e chama a IA; o texto devolvido pode ser copiado, editado no ecrã ou regenerado.

## Stack e decisões técnicas

- **Frontend:** uma única página em HTML, CSS e JavaScript puro (sem framework), desenhada para carregar depressa e manter o estado apenas durante a sessão — por ser uma demonstração, o perfil não é persistido (o `localStorage` é limpo ao carregar).
- **API:** a chave nunca vai para o browser. O pedido é enviado para uma função no servidor (`netlify/functions/chat.js`), que chama a API do Gemini e devolve só o texto final. A função tenta modelos e endpoints do Gemini em cascata, dentro de um orçamento de tempo, para caber no limite de execução da Netlify.
- **Deploy:** Netlify, com a função serverless a servir de intermediária (configurado em `netlify.toml`). Assim o front-end continua estático e a chave fica só no ambiente do servidor.

## Como correr localmente

Requisitos: Node.js e a Netlify CLI.

1. Define a variável de ambiente com o nome **`Gemini_API_Key`** (o valor da chave não deve ser escrito em ficheiros do projeto).
2. Arranca o ambiente local:

```bash
netlify dev
```

O site fica disponível no endereço local indicado pela Netlify, já com a função ativa.



## Autor

César de Andrade Caçador — huntercac@gmail.com
