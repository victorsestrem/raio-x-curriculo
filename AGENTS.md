# Raio-X do Currículo — AGENTS.md

```
Herdar SLabs Kit: sim (projeto interno da SestremLabs)
Tipo de projeto: Sistema/App
Motor de melhorias: ligado (régua = SLabs Kit)
Resumo de subida: obrigatório — todo push/PR, merge na main e deploy em homologação ou
produção termina com o resumo da skill `resumo-de-subida` (o que subiu, aprovações, o que falta,
esperando você, risco/volta atrás e previsão).
Push: só por ordem do Victor, um a um — ele diz "push", a coordenadora roda `liberar-push.sh`,
empurra e grava a linha em `docs/SUBIDAS.md`; sessão de atividade nunca empurra.
Open source: sim — exceção declarada pelo Victor em 18/12/2026 09:59. Repositório público
(victorsestrem/raio-x-curriculo), decisão dele às 10:03.
Idioma: repositório em inglês (código, commits, README, ADRs); tela do site em português.
Arquivos de processo da casa (este bloco, docs/decisoes.md, docs/melhorias/, docs/aprendizados.md,
docs/SUBIDAS.md, ESCOPO.md) ficam em português.
```

## What it is

A free, open source web app. Drop your resume (PDF or Word), paste a job description, pick the
Brazilian (BR) or American (US) format, and get: a match score with what you have, what is missing
and what you have under another name; an ATS-readability check; an optional AI rewrite using **your
own** API key; and a download in Word and PDF. Everything runs in the browser. Plan and scope:
`ESCOPO.md`.

## Stack

Vite 8 + React 19 + TypeScript 5.9 (`strict`), Tailwind 4, zod 4, pdfjs-dist, mammoth, docx,
Vitest + Playwright. Static SPA hosted on GitHub Pages. No server, no database. Node 24.

## Architecture (Ports & Adapters)

```
src/domain/          pure TypeScript business rules — no DOM, no network, no libraries but zod
src/application/     use cases + ports (interfaces)
src/infrastructure/  adapters: parsing (pdf.js, mammoth), llm (providers), export (docx, pdf), storage
src/ui/              React; talks only to application/
```

Dependencies point inward only (`ui → application → domain`; `infrastructure → application/ports`).
`dependency-cruiser` enforces it in CI.

## Project rules

1. **The resume never leaves the browser** except in the AI call the user turned on, straight to the
   provider they chose. CSP `connect-src` lists only the AI provider domains.
2. **No real resume in git, ever.** Only fictional resumes under `fixtures/`. `.gitignore` blocks
   `*.pdf`/`*.docx` elsewhere.
3. **No API key of ours in the project.** AI uses the user's key, kept in memory by default.
4. **The AI never invents experience.** It only rewrites what is in the resume; gaps become
   questions. A test guards this rule.
5. No analytics, trackers or third-party scripts.
6. UI copy in Portuguese; code, comments, commits and docs in English.
7. Conventional Commits (`feat(matching): …`); nothing lands on `main` without a PR.
8. Tests and builds on the Mac go through the `slabs-pesado` gatekeeper (skill `regras-carga`).

## Commands

Node 24 (`.nvmrc`). On the Mac, prefix every test, build or install with `slabs-pesado`.

| Command | What it does |
|---|---|
| `npm ci` | Install exact dependencies from the lockfile |
| `npm run dev` | Dev server at http://localhost:5183/raio-x-curriculo/ (fixed port, `--strictPort`) |
| `npm run build` | `tsc -b`, Vite build to `dist/`, then prerender the page into `dist/index.html` |
| `npm run preview` | Serve `dist/` at http://localhost:4183/raio-x-curriculo/ (used by e2e) |
| `npm run typecheck` | `tsc -b` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| `npm run lint` | ESLint flat config: typescript-eslint `strict` + `stylistic` + react-hooks |
| `npm run format` / `format:check` | Prettier write / check |
| `npm test` | Vitest unit tests with V8 coverage; `src/domain/**` must stay at 90% or more |
| `npm run test:e2e` | Playwright against `npm run preview` (first time: `npx playwright install chromium`) |
| `npm run depcruise` | Layer rules in `.dependency-cruiser.cjs` (`ui → application → domain`) |

CI (`.github/workflows/slabs-ci.yml`) runs lint, format:check, typecheck, depcruise, build, test and
test:e2e. `deploy-pages.yml` publishes `dist/` to GitHub Pages on every push to `main`; `codeql.yml`
scans the code. The approved visual reference is in `design/b-blue/`.
