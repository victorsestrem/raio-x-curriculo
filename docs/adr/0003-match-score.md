# ADR 0003 — Match score without AI

- **Status:** accepted
- **Date:** 2026-12-20

## Context

The first thing the app tells a user is how well their resume fits the job they pasted: what the
job asks for that the resume has, what it has under another name, what is missing, and a score
from 0 to 100. This must work without an API key, offline, and give the same answer every time, so
it cannot depend on an AI model. It must also be explainable: a person should be able to redo the
score by hand and see why a term counted.

The job description is pasted by the user and is untrusted input. It may be huge or built to slow
the page down.

## Decision

1. **The job is read with a term table, not guessed.** `src/domain/matching/term-table.ts` lists
   about 150 groups of skills, tools, certifications, languages and job titles, in Portuguese and
   English. Inside a group, each _name_ is a synonym of the others, and each name lists its
   spellings. Ordinary words are never turned into terms. Two narrow exceptions catch what the table
   does not know: acronyms ("HANA") and technology names with symbols ("C#", "Svelte.js"), with a
   stop list for job-ad words ("CLT", "PJ", "PTO").
2. **Comparison happens on normalized tokens.** Lowercase, no accents, simple singular rules for
   Portuguese and English, and a glued form for multi-word names, so "Power BI", "power-bi" and
   "PowerBI" meet, and so do "Painéis" and "painel". Matching is longest first and never overlaps:
   "Excel avançado" wins over "Excel".
3. **Sections decide importance.** Lines under "Requisitos"/"Requirements" (and lines with no
   heading) are **required**; lines under "Diferenciais"/"Nice to have", or lines that say
   "diferencial", "desejável", "a plus", are **nice to have**; "Benefícios"/"About us" are skipped.
   A term asked for in both places counts as required.
4. **Each term gets one status.** **have** — the resume uses a name the job used, alone or inside a
   longer name of the group (the job asks for "Excel", the resume says "Excel avançado"; "SQL"
   inside "consultas SQL"); **have under another name** — the resume uses another name of the same
   group ("planilhas" for "Excel"); **missing** — neither. Every occurrence keeps its line and
   character range, so the screen can highlight it.
5. **The score:**

   ```
   score = floor(100 × Σ weight × credit / Σ weight)
   weight: required = 2, nice to have = 1
   credit: have = 1, have under another name = 0.5, missing = 0
   ```

   Example: SQL (required, have) + Power BI (required, have) + Excel (required, found as
   "planilhas") + Tableau (nice to have, missing) = (2 + 2 + 1 + 0) / 7 = 71.

   Rounding down means 100 only when every term is there by its own name. A job with no
   recognizable terms gets no score at all: the user is told to paste the full description.

6. **Limits before rules.** The job text is refused above 20,000 characters (a job ad is one or two
   pages) with its own message. Lines are broken at 1,000 characters before the scan, and the scan
   looks at most a fixed number of words ahead (the longest spelling in the table), so time grows
   linearly with the text. Unit tests read 200,000 characters of job and of resume in under a second.

## Consequences

- The result is deterministic and explainable, and it runs before any AI is configured.
- The table is the product's vocabulary. A skill it does not know is invisible unless it is an
  acronym or a symbol name; contributors extend it (CONTRIBUTING.md, "Adding a term or a synonym").
  A test rejects a spelling that belongs to two groups.
- Very short or ambiguous words ("R", "C", "Go", "sem", "word") are left out on purpose, so the
  score never counts an ordinary word as a skill. The price is that a job asking for "R" alone is
  not scored on it. Short names that are safe only when written as names ("React", "Swift", "ML",
  "IA", "PO") are kept but must appear exactly like that, case included.
- Weights are a judgment call, kept as two named constants (`IMPORTANCE_WEIGHT`, `STATUS_CREDIT` in
  `score.ts`) so a later change is one line and one ADR update.
- The ATS check (phase 4) and the AI rewrite (phase 6) can reuse the same terms and occurrences.
