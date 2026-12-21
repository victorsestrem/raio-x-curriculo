# ADR 0006 — AI rewrite: free, without contact details, never inventing

- **Status:** accepted
- **Date:** 2026-12-21

## Context

The rewrite turns each bullet into _action + what was done + result_ and writes a three-line summary
for the job. It is the first feature that sends the resume out of the browser, so it has to be
optional, free, and use the person's own account: the project has no server and no API key of its
own, and never will. Phase 6 was split in two (decision of 2026-12-21): **6a**, free paths only;
**6c**, keys pasted from other providers. Only the resume without contact details may be sent.

## Decision

1. **A port, not a vendor.** `LlmProvider` (`src/application/ports/llm-provider.ts`) takes rules, data
   and a JSON Schema and returns text; `LlmConnector` signs the person in and returns a provider. The
   use case (`src/application/rewrite-resume.ts`) owns the request and reads the answer. Phase 6c adds
   adapters, not use cases.
2. **What goes out.** `buildRewriteSource` (`src/domain/rewrite/`) sends the summary, each job's
   title, company, dates and bullets, and the rest of the resume as context. It drops the name (word
   by word, as a name is written), e-mail, phone numbers, links, addresses, "City, ST" and every
   personal data field the stricter format (US) forbids: tax and national IDs, birth date, age and
   marital status. This runs over every field, because a phone number can sit in a bullet or in text
   the reader could not place. A unit test and an end-to-end test check that none of the fictional
   resume's contact details reach the request. The cost is paid on purpose: a company named after the
   person, or followed by its state, loses that word.
3. **JSON in, JSON out.** The request carries the rules, the data as JSON and a strict JSON Schema; the
   answer is validated with zod (`parseRewriteAnswer`), with every size capped. Only sentences the
   resume has can be replaced, by id. The same reader takes an answer pasted back from a chat, so it
   also accepts JSON inside a code fence.
4. **The no-invention guard needs no AI.** `findInventedTerms` compares each new sentence with what was
   sent, using the match's normalization and term groups (ADR 0003): a number, a known term whose
   group the resume does not have ("Tableau"), or a capitalized name or acronym away from the start
   of a sentence is flagged. A synonym ("planilhas" for "Excel"), a glued spelling ("PowerBI") or a
   new word order is not. The person sees the warning beside the sentence before accepting it. It
   catches what is likely new, not all of it: a new lowercase word that is not a known term passes.
5. **Two free paths.**
   - **Copy the prompt.** No account: the page copies the rules and the data, the person pastes them
     into the chat they already use and pastes the answer back. The screen says that the chat's own
     terms apply (free Gemini, for instance, may train on the text and have people read it).
   - **Sign in with OpenRouter**, by OAuth PKCE. No app to register and no secret of ours. The sign-in
     runs in a small window so the page keeps the resume in memory; the window comes back to this
     site with the code and hands it over on a `BroadcastChannel`, checked against a random `state`.
     The key lives in a closure in the tab's memory and is gone on reload. OpenRouter's PKCE guide
     asks that the key never be stored in browser storage, so there is no "remember me" option.
6. **Free models that keep no data.** Checked on 2026-12-21 in the provider list of each of the 14
   `:free` models: only GLM 5.3, served by Decart, neither trains on nor keeps prompts. Gemma 4
   (Google AI Studio) keeps them for 55 days without training and is left out, because the screen
   promises a provider that does not keep the text; the others train on it. Requests go to
   `OPENROUTER_FREE_MODELS` (GLM 5.3 alone) with `provider.data_collection: "deny"`, so OpenRouter
   itself refuses to route to a provider that collects data, now or later; when none is left, the
   screen suggests copying the prompt. Free models allow 50 requests a day without credits.
7. **The score before and after** comes from the same use case as the match, on the resume with the
   accepted sentences; the download uses that resume too. The name and contact details, never sent,
   stay in it.
8. **Content-Security-Policy.** `connect-src` now lists only `https://openrouter.ai`. Phase 6c adds
   each provider when its adapter lands.

## Consequences

- The resume leaves the browser only after a click on "Reescrever com a OpenRouter", and only to
  OpenRouter. The copy path sends nothing: the person does.
- The model list will age. `data_collection: "deny"` keeps the privacy promise when it does; an empty
  list shows as "no free model available", not as a leak.
- Phase 6c (Groq, Anthropic, OpenAI and paid Gemini with a pasted key) reuses the port, the request,
  the guard and the review screen; it only adds adapters, the key field and their CSP entries.
