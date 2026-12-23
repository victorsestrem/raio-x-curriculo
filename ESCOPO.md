---
nome: Raio-X do Currículo
categoria: produto-open-source
cliente: SLabs (interno)
editores: [Victor Sestrem]
stack: Vite 8 + React 19 + TypeScript 5.9 (SPA estática, sem servidor)
runtimes: [node 24]
repo: a criar — victorsestrem/<nome> (público, decisão do Victor 18/12/2026 10:03)
status: plano — aguardando OK do Victor
atualizado_em: 2026-12-18
---

# Raio-X do Currículo — plano e escopo (v0, para o OK do Victor)

## 1. O que é

Site grátis e de código aberto. A pessoa solta o currículo (PDF ou Word), cola o texto da vaga e
escolhe o modelo **BR** ou **US**. Recebe:

1. **Aderência** (sem IA): o que a vaga pede × o que o currículo tem — *tem / falta / tem com outro
   nome* — e uma nota de 0 a 100.
2. **Leitura por robô de RH / ATS** (sem IA): duas colunas, tabela, texto em imagem, seções fora do
   padrão, datas, contato, tamanho.
3. **Reescrita** (IA opcional, chave da própria pessoa): bullets *verbo + feito + resultado* e um
   resumo de 3 linhas para a vaga. **Só usa o que já está no currículo**; o que falta vira pergunta.
4. **Download** em Word e PDF no modelo escolhido, com a nota antes e depois.

Tudo roda **no navegador**. O currículo não vai para servidor nenhum (dado pessoal, LGPD). A única
saída de rede é a chamada à IA que a pessoa ligou, direto do navegador dela para o provedor dela.

## 2. Idioma e hospedagem (Victor, 18/12/2026 10:03)

- **Repositório em inglês**: código, nomes, comentários, commits, README e docs técnicas.
- **Site em português** (a tela). O modelo US gera o currículo com títulos de seção em inglês.
- **Repositório público** em `victorsestrem/`, licença MIT. Criar o repositório é gesto com o "sim"
  do Victor na hora (ver Pendente).
- **Hospedagem grátis no GitHub Pages**, publicado pelo GitHub Actions a cada merge na `main`.

## 3. Arquitetura — Ports & Adapters (hexagonal), por assunto

Por que esta: é reconhecida no mercado, separa regra de negócio de biblioteca e deixa cada peça
testável sozinha. O "domínio" não importa React, pdf.js nem fetch — só TypeScript puro.

```
src/
  domain/                 regras puras, 100% testadas (sem DOM, sem rede)
    resume/               modelo do currículo (JSON Resume 1.11.0) + validação zod
    job/                  extração de requisitos da vaga (habilidades, senioridade, idiomas)
    matching/             aderência e nota 0–100, sinônimos ("tem com outro nome")
    ats/                  checagens de leitura por robô
    rewrite/              regras da reescrita (verbo+feito+resultado, "nunca inventar")
  application/            casos de uso: AnalyzeResume, RewriteResume, ExportResume
    ports/                interfaces: ResumeParser, LlmProvider, DocumentExporter, KeyStore
  infrastructure/         adaptadores que implementam as portas
    parsing/              pdf.js (PDF) e mammoth (DOCX) → texto → JSON Resume
    llm/                  OpenRouter, Anthropic, OpenAI, Gemini (fetch direto, com prazo)
    export/               docx (Word) e gerador de PDF; templates BR e US
    storage/              chave de IA em memória (padrão) ou sessionStorage (opt-in)
  ui/                     React: telas, componentes, hooks (só fala com application/)
  main.tsx
```

- A direção das dependências (`ui → application → domain`, `infrastructure → application/ports`)
  é **conferida no CI** pelo `dependency-cruiser`: import na direção errada reprova o PR.
- A IA é uma porta (`LlmProvider`): trocar de provedor é trocar um adaptador.
- **Adaptação da ARQUITETURA.md da casa:** ela foi escrita para Next.js com banco. Aqui não há
  servidor nem banco, então valem as mesmas ideias (camadas, uma direção, config num lugar só,
  serviço de fora com prazo), sem `actions.ts`/`repository.ts`.

## 4. Stack (versões conferidas no npm em 18/12/2026)

| Peça | Escolha | Versão | Licença |
|---|---|---|---|
| Linguagem | TypeScript (modo `strict`) | 5.9.3 (a casa fica no 5.x; o 7 é novo demais) | Apache-2.0 |
| Build | Vite | 8.4.4 | MIT |
| Tela | React | 19.3.1 | MIT |
| Estilo | Tailwind CSS (+ shadcn/ui se o layout escolhido pedir) | 4.3.5 | MIT |
| Validação | zod | 4.6.7 | MIT |
| Ler PDF | pdfjs-dist (em Web Worker) | 6.5.438 | Apache-2.0 |
| Ler Word | mammoth | 1.13.1 | BSD-2 |
| Gerar Word | docx | 9.17.0 | MIT |
| Gerar PDF | **a decidir por teste** (pdfmake 0.3.16 ou pdf-lib 1.17.1) | — | MIT |
| Testes | Vitest + Playwright | 5.1.2 · 1.66.1 | MIT · Apache-2.0 |
| Formato de dados | JSON Resume | schema 1.11.0 | MIT |

PDF de saída: a regra é **texto real, selecionável** (robô de RH não lê PDF feito de imagem). Antes
de escolher, um teste curto gera o mesmo currículo nas duas bibliotecas e confere copiar-e-colar e a
leitura de volta pelo pdf.js. Vence a que passar com menos peso.

## 5. IA com a chave da pessoa (conferido em 18/12/2026)

| Provedor | Como conecta | Chamada direto do navegador |
|---|---|---|
| **OpenRouter** (recomendado) | botão **Conectar** — login OAuth PKCE, devolve a chave da pessoa, sem registrar app | sim (CORS `*`, testado) |
| Anthropic | colar a chave | sim, com o header `anthropic-dangerous-direct-browser-access` |
| OpenAI | colar a chave | sim (CORS testado) |
| **Groq** (plano grátis) | colar a chave | sim (CORS `*`, testado em 21/12/2026) |
| Google Gemini (**só chave paga**) | colar a chave | sim no endpoint nativo; o compatível com OpenAI tem relato de erro |

**IA grátis (Victor, 21/12/2026, "Conta de cada pessoa"):** nenhuma chave nossa. Três caminhos:
1. **Copiar o pedido pronto** — sem chave: o site monta o texto (currículo, vaga e a regra "não
   invente nada") e a pessoa cola no ChatGPT, Claude ou Gemini dela.
2. **OpenRouter com modelos grátis** — 50 pedidos por dia por pessoa sem comprar crédito. Conferido em
   21/12/2026 na lista de provedores de cada modelo `:free`: só o GLM 5.3 (Decart) não treina nem
   guarda o texto; os outros guardam ou treinam. Todo pedido vai com `data_collection: "deny"` e a
   tela diz isso ao lado do botão (ADR 0006).
3. **Groq** — conta grátis da pessoa.

O Gemini grátis fica de fora: os termos dizem que o conteúdo melhora produtos do Google, pode ser lido
por pessoas e não deve ter dado pessoal. A tela avisa isso ao lado do campo.

- A chave fica **só na memória da aba** por padrão; "lembrar neste navegador" é opção explícita.
  Nunca vai para o repositório, nunca para servidor nosso (não existe servidor nosso).
- CSP da página: `connect-src` só para os domínios de IA em uso — na 6a, só `openrouter.ai`; os da tabela voltam na 6c. Nada de analytics nem script de fora.
- **A OpenRouter pede que a chave não vá para nenhum armazenamento do navegador.** Na 6a ela fica só na memória da aba; o "lembrar neste navegador" fica fora.
- Sem chave, tudo que não é reescrita funciona.

## 6. Modelos BR e US (fontes)

- **US**: 1 página como regra (2 para carreira longa), sem foto, idade, data de nascimento ou estado
  civil (Harvard Career Services). Bullets com verbo e resultado com número.
- **BR**: 1 página para começo de carreira, 2 com experiência (Robert Half BR); sem CPF/RG; foto só
  se a vaga pedir.
- Ambos em uma coluna, seções com nome padrão, fonte comum — o que o robô de RH lê bem.

## 7. Qualidade (o código é vitrine para recrutadores)

- ESLint (typescript-eslint `strict`) + Prettier; `tsc --noEmit` no CI.
- Testes: unidade no `domain/` (meta ≥ 90% de cobertura), integração nos adaptadores com
  currículos **fictícios** em `fixtures/`, ponta a ponta com Playwright (soltar → resultado →
  baixar). Nenhum currículo real no git.
- CI no GitHub Actions: lint, tipos, testes, build, e2e, `dependency-cruiser`; ações fixadas por SHA.
- Dependabot, CodeQL, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, modelo de PR e issue.
- Commits no padrão Conventional Commits, em inglês; nada na `main` sem PR.
- Decisões de arquitetura em `docs/adr/` (ADR curtos, em inglês).
- README em inglês (com GIF da ferramenta, diagrama da arquitetura, "como rodar", "como
  contribuir") e `README.pt-BR.md`.
- Tela: portões do `/ui-ux` (24 tamanhos, WCAG 2.2 AA, Lighthouse celular).

## 8. Fases (cada uma é um PR revisado)

| # | Entrega | Pronto quando |
|---|---|---|
| 0 | Layouts (5) → Victor escolhe | escolha registrada |
| 1 | Esqueleto: Vite+React+TS, lint, testes, CI, Pages, docs de open source | CI verde, página "olá" no Pages |
| 2 | Leitura: PDF/DOCX → JSON Resume | 6 currículos fictícios lidos nos testes |
| 3 | Aderência + nota (sem IA) | testes de domínio verdes |
| 4 | Robô de RH / ATS | checagens com casos bons e ruins |
| 5 | Exportar Word e PDF, BR e US | arquivo gerado é relido pelo pdf.js com o mesmo texto |
| 6a | IA grátis (Victor, 21/12/2026 18:48, "1 dividir, 2 sem contato"): copiar o pedido pronto, OpenRouter com login (modelos grátis), reescrita sem inventar com a trava "não inventa" sem IA, nota antes e depois; à IA vai o currículo sem e-mail, telefone, links e documentos, e **a pessoa vê, corrige e confirma o texto exato antes** (Victor, 23/12/2026 11:16, "1 mostrar"), com as palavras do campo do nome tiradas quando aparecem como nome; a vaga vai junto, recolhida e sem edição, para conferir | e2e com provedor falso; teste "não inventa"; teste de que o que a tela mostra é o que sai |
| 6c | Chaves coladas: Groq, Anthropic, OpenAI e Gemini pago, no mesmo fluxo da 6a | e2e com provedor falso por adaptador |
| 6b | Sem IA (Victor, 21/12/2026, "As duas primeiras"): revisor de frases (frase sem verbo de ação, sem número ou longa demais) e perguntas de entrevista a partir do que falta na vaga | testes de domínio com casos bons e ruins |
| 7 | Acabamento: 24 tamanhos, acessibilidade, README com GIF | laudos do `/ui-ux` passando |
| 8 | Auditoria completa: QA, pentest, retest, responsividade nos 24 tamanhos, vulnerabilidades e dependências, revisão do inglês do repositório por nativo, arquitetura e otimização de código (skill `slabs-qa`, laudo com retest) | laudo do `slabs-qa` com retest, sem achado aberto que bloqueie |
| 9 | Lançamento: Pages no ar + rascunho do post do LinkedIn (depende da fase 8 aprovada) | fase 8 aprovada e "sim" do Victor |

## 9. Fora do escopo da v1

Conta de usuário, servidor, banco, IA nossa paga, ler link do LinkedIn (bloqueia leitura), carta de
apresentação, outros idiomas além de PT e EN, app de celular.

## 10. Para o post

O número "75% dos currículos são cortados por robô" **não entra**: veio de propaganda de 2012 de uma
empresa que vendia otimização de currículo e nunca mostrou como mediu; hoje é tratado como mito.
O post fala do que a ferramenta mostra, sem número sem fonte.
