# ADR 0001 — Ports and Adapters architecture

- **Status:** accepted
- **Date:** 2026-12-18

## Context

Raio-X do Currículo is a static single-page app with no server and no database. It reads a resume
(PDF or Word), compares it with a job description, checks how an applicant tracking system (ATS)
would read it, optionally rewrites it through an AI provider chosen by the user, and exports Word and
PDF files.

Most of that is business logic (matching, scoring, ATS checks, rewrite rules) that must be easy to
test without a browser. The rest depends on libraries that may change: pdf.js, mammoth, docx and four
AI providers. The code is also public and meant to be read, so its structure has to be obvious.

## Decision

Use **Ports and Adapters** (hexagonal architecture), organized in four layers under `src/`:

| Layer             | Holds                                                                      | May import                      |
| ----------------- | -------------------------------------------------------------------------- | ------------------------------- |
| `domain/`         | Pure business rules and types                                              | `zod` only                      |
| `application/`    | Use cases and **ports** (interfaces such as `ResumeParser`, `LlmProvider`) | `domain/`                       |
| `infrastructure/` | **Adapters** that implement the ports with real libraries                  | `application/ports/`, `domain/` |
| `ui/`             | React components                                                           | `application/`                  |

`src/main.tsx` is the composition root: the only place that wires the UI to concrete adapters.

The direction is enforced by [dependency-cruiser](../../.dependency-cruiser.cjs) in CI. An import
that points the wrong way fails the pull request.

Layers are created when they get their first real file; there are no empty folders. Phase 1 ships
`domain/`, `application/` and `ui/`; `infrastructure/` arrives with the first adapter (resume parsing).

## Consequences

- The domain is tested with plain unit tests, with no DOM and no library mocks (coverage goal: 90%).
- Swapping pdf.js, an AI provider or the export library means writing a new adapter, not touching
  the rules.
- More files and indirection than a flat React app. For this project the trade is worth it: the
  rules are the product, and the libraries around them are the part most likely to change.
- The server-side pieces of the house's Next.js architecture (`actions.ts`, `repository.ts`) do not
  apply here; the same ideas (layers, one direction, configuration in one place, external calls with
  a timeout) carry over.
