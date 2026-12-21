# Contributing

Thanks for helping! This guide is short on purpose. The architecture is explained in the
[README](README.md#architecture) and in [ADR 0001](docs/adr/0001-ports-and-adapters.md).

## The rule that comes before all others

**Never send a real resume**, or a screenshot with real personal data: not in an issue, not in a
pull request, not as a test file. That goes for your resume and anyone else's. Use made-up people,
companies and dates only. Test files live under `fixtures/` and must be fictional; `.gitignore`
blocks `*.pdf` and `*.docx` everywhere else.

Found a security issue? Do not open an issue: follow [SECURITY.md](SECURITY.md) and report it
privately.

## Run it locally

You need [Node.js](https://nodejs.org/) 24 (see [`.nvmrc`](.nvmrc)).

```bash
git clone https://github.com/victorsestrem/raio-x-curriculo.git
cd raio-x-curriculo
npm ci
npm run dev
```

Open <http://localhost:5183/raio-x-curriculo/>.

## Before you open a pull request

Run the same checks as CI:

```bash
npm run lint
npm run format:check
npm run typecheck
npm run depcruise
npm test
npm run build
npm run test:e2e
```

The first `npm run test:e2e` needs a browser: `npx playwright install chromium`.

Found a bug? Write the failing test first, then the fix.

## Code rules

- **Dependencies point inward** (`ui → application → domain`; `infrastructure → application/ports`).
  `npm run depcruise` fails otherwise. Business rules belong in `src/domain/`, with unit tests.
- **The resume never leaves the browser.** No network call to anything but the AI provider the user
  turned on. The CSP `connect-src` in `index.html` is the second lock; do not widen it without
  opening an issue first.
- **The AI never invents experience.** It only rewrites what is in the resume; gaps become questions.
- **No analytics, trackers, third-party scripts or web fonts.**
- **TypeScript strict:** no `any`, and no non-null assertions to silence the compiler.
- **Language:** code, comments, commits and docs in English; screen copy in Portuguese.
- **Style:** Prettier and [`.editorconfig`](.editorconfig) decide formatting; run `npm run format`.

## Adding a term or a synonym

The match score only knows the terms listed in
[`src/domain/matching/term-table.ts`](src/domain/matching/term-table.ts) (why: [ADR 0003](docs/adr/0003-match-score.md)).
It is the easiest place to help, and it needs no other code.

- **One line is one group**: things a recruiter would accept for one another. Each argument after
  the category is one **name**; `|` separates spellings of the same name.

  ```ts
  group('tool', 'excel avançado', 'excel', 'planilhas|planilha eletrônica|spreadsheets'),
  ```

  A resume with the same name the job used counts in full; another name of the group counts half.

- **Write each spelling once, the natural way.** Case, accents, plurals, hyphens and glued forms
  ("Power BI" / "powerbi") are normalized for you.
- **Leave out ambiguous words.** A spelling that is also an everyday word ("R", "Go", "sem", "word")
  would count as a skill in any job ad. When a short word is only safe as a name, start it with
  `=` and it must then appear exactly like that, case included: `=React` matches "React" but not
  "react quickly", `=IA` matches "IA" but not "ele ia".
- **A spelling belongs to one group only.** `npm test` fails and names the clash otherwise.
- Add a line to `term-index.test.ts` or `match.test.ts` when the new group has a tricky spelling,
  and use made-up job text only.

## Commits and pull requests

- [Conventional Commits](https://www.conventionalcommits.org/): `feat(matching): …`, `fix(ats): …`,
  `docs: …`. One logical change per commit.
- Pull request titles need a scope, `type(scope): what changes`; CI checks it.
- Fill in the [pull request template](.github/pull_request_template.md): Summary, Changes, How I
  tested, Security notes and Rollback. If you changed the screen, attach a screenshot made with a
  fictional resume.
