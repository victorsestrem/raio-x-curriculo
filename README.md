# Raio-X do Currículo

[![CI](https://github.com/victorsestrem/raio-x-curriculo/actions/workflows/slabs-ci.yml/badge.svg)](https://github.com/victorsestrem/raio-x-curriculo/actions/workflows/slabs-ci.yml)
[![CodeQL](https://github.com/victorsestrem/raio-x-curriculo/actions/workflows/codeql.yml/badge.svg)](https://github.com/victorsestrem/raio-x-curriculo/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** · [Português](README.pt-BR.md)

> **Resume X-Ray.** Drop your resume and a job description, see how well they match, find out what
> an applicant tracking system (ATS) cannot read, and get a version in the Brazilian or American
> format. Everything runs in your browser.

🚧 **Work in progress.** Reading the resume, the match score, the ATS check, the download and the
free AI rewrite already work. Pasting a key from other AI providers comes next (see
[Roadmap](#roadmap)).

## What it does

1. **Match score (no AI):** what the job asks for versus what your resume shows, split into _you have
   it_, _missing_ and _you have it under another name_, with a score from 0 to 100.
2. **ATS check (no AI):** two columns, tables, text inside images, non-standard section names, dates,
   contact details and length.
3. **Honest rewrite (optional AI, free, your own account):** bullets in the _action + result_ shape
   and a short summary for the job. It only uses what is already in your resume; anything missing
   becomes a question for you, never an invented line. Every number or name in a new sentence that
   your resume does not have is flagged before you accept it, and the score is shown before and
   after. Sign in with OpenRouter (free models only), or copy the prompt into any chat you use.
4. **Download (no AI):** your resume in Word and PDF, in the BR or US format. The text is your
   own: only the titles, the way dates are written and the page size follow the format, and personal
   data it does not use (such as ID numbers) stays out.

## Privacy

- **Your resume leaves your computer only if you send it to the AI, and you see the exact text
  first.** It is read and analyzed inside the browser tab. There is no server and no database.
- **The only network call is the AI rewrite you turn on yourself**, sent straight from your browser
  to OpenRouter with your own free account. E-mails, phones, links and ID numbers in known shapes
  are taken out, and the words of the name field where they appear as a name; you check the rest,
  the job ad included, and edit the resume before it goes. Only free models whose provider neither
  keeps nor trains on the text are asked ([ADR 0006](docs/adr/0006-ai-rewrite.md)).
- **Your key stays in memory** and disappears when you close or reload the tab.
- The page's [Content-Security-Policy](index.html) only allows connections to OpenRouter. No
  analytics, no trackers, no third-party scripts or fonts.

## Run it locally

Requires [Node.js](https://nodejs.org/) 24 (see [`.nvmrc`](.nvmrc)).

```bash
git clone https://github.com/victorsestrem/raio-x-curriculo.git
cd raio-x-curriculo
npm ci
npm run dev
```

Then open <http://localhost:5183/raio-x-curriculo/>.

## Scripts

| Script              | What it does                                                             |
| ------------------- | ------------------------------------------------------------------------ |
| `npm run dev`       | Dev server on port 5183 with hot reload                                  |
| `npm run build`     | Type-checks, builds to `dist/` and prerenders the page into static HTML  |
| `npm run preview`   | Serves the production build on port 4183                                 |
| `npm run typecheck` | TypeScript in strict mode, no emit                                       |
| `npm run lint`      | ESLint (typescript-eslint `strict` + React Hooks rules)                  |
| `npm run format`    | Formats the code with Prettier (`format:check` only checks)              |
| `npm test`          | Unit tests with Vitest and V8 coverage (domain must stay at 90% or more) |
| `npm run test:e2e`  | End-to-end tests with Playwright against the production build            |
| `npm run depcruise` | Fails if an import breaks the architecture's dependency direction        |

## Architecture

**Ports and Adapters** (hexagonal). Business rules live in a pure TypeScript core; libraries and
the browser stay at the edges. Dependencies only point inward, and
[dependency-cruiser](.dependency-cruiser.cjs) enforces it in CI.

```mermaid
flowchart LR
  UI["ui/<br/>React components"] --> APP["application/<br/>use cases + ports"]
  APP --> DOMAIN["domain/<br/>pure rules (TypeScript + zod)"]
  INFRA["infrastructure/<br/>adapters: pdf.js, mammoth, docx, pdfmake, AI providers"] -.implements.-> PORTS["application/ports"]
  INFRA --> DOMAIN
  MAIN["main.tsx<br/>composition root"] --> UI
  MAIN --> INFRA
```

```text
src/
  domain/          pure business rules: no DOM, no network, no library but zod
  application/     use cases and ports (interfaces)
  infrastructure/  adapters that implement the ports (from phase 2 on)
  ui/              React; talks only to application/
  main.tsx         composition root: wires the UI to the adapters
```

Why this shape, and what it costs: [ADR 0001](docs/adr/0001-ports-and-adapters.md).

**Stack:** Vite 8, React 19, TypeScript 5.9 (`strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`), Tailwind CSS 4, zod 4, Vitest 5, Playwright. Static site on GitHub
Pages, deployed by [GitHub Actions](.github/workflows/deploy-pages.yml). All actions are pinned by
commit SHA; Dependabot and CodeQL watch the supply chain.

## Roadmap

| Phase | Delivers                                                         |
| ----- | ---------------------------------------------------------------- |
| 1     | Skeleton: tooling, tests, CI, GitHub Pages, entry screen ✅      |
| 2     | Reading: PDF and DOCX into a structured resume (JSON Resume)     |
| 3     | Match score, no AI                                               |
| 4     | ATS readability checks                                           |
| 5     | Word and PDF export, BR and US formats                           |
| 6a    | Free AI rewrite (OpenRouter or a copied prompt), never inventing |
| 6b    | Sentence checker and interview questions, no AI                  |
| 6c    | Pasted keys: Groq, Anthropic, OpenAI and paid Gemini             |
| 7     | Polish: 24 screen sizes, accessibility, README with a demo       |
| 8     | Full audit: QA, pentest, retest, 24 sizes, dependencies, review  |
| 9     | Launch, after the audit passes                                   |

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first; the one rule that comes
before all others is **never share a real resume**, only fictional ones. Please follow the
[Code of Conduct](CODE_OF_CONDUCT.md). Security issues go through [SECURITY.md](SECURITY.md),
privately.

## License

[MIT](LICENSE) © Victor Sestrem · [Third-party notices](THIRD-PARTY-NOTICES.md) · [Sestrem Labs](https://sestremlabs.com.br/)
