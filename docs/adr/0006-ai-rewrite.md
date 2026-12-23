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
2. **What goes out: a list of allowed fields, then a sweep.** `buildRewriteSource`
   (`src/domain/rewrite/`) sends only the summary, each job's position, company, dates and bullets,
   the courses and the skills. Never the headline nor text the reader could not place: when the
   reader does not recognize the name, the header lands there, name and all. Every resume text
   sent then goes through `scrubOutgoingText`, which does not try to recognize contact
   details one by one: it removes every word with "@", with a slash or shaped like a domain of any
   ending, every run of seven digits or more, spelled-out e-mails, labeled contacts, streets and
   "City, ST"; the personal data the stricter format (US) forbids and the person's name, word by word,
   go too. Known terms survive ("Node.js", "CI/CD"), and so does a sum of money after its currency
   sign. A unit test holds every leak an audit found, in every field, and proves none reaches the
   request or the text to paste; an end-to-end test checks the fictional resume's contact details.
   The cost is paid on purpose: "Curitiba/PR", a company named after the person and a shared word
   with a slash are lost to the AI, which then rewrites without them. Known limits, not caught
   today: a lot address with no street word ("Quadra 5 Lote 3"), a "PO Box", a UK postcode, age
   and marital status with no label ("35 anos, casada"), a name written in lowercase, a
   neighborhood with no keyword after the street ("…, Bela Vista") and a handle written as one
   capitalized word ("GitHub Anasouza"). A short street stops at its number and its named
   complements ("apto 32", "bairro batel"), so a phrase that looks like one is still cut
   ("Avenida de vendas 2020"). The job ad is not the person's: `scrubJobText` takes out only what
   reaches someone (e-mails, phones, links, domains) and keeps its vocabulary with a slash
   ("React/Next.js").

   **The name is asked, never guessed.** When the reader finds the name, it is cut word by word.
   When it finds none, the AI box asks "Seu nome, para tirar do pedido", filled in with a guess
   (the header's first piece), and nothing can be sent or copied until the person confirms it. A
   guess was tried first and failed an audit: the reader joins the header's pieces with " · ", so
   "Ana Souza - Analista de BI" became one name and cut "Analista" and "BI" from the whole resume,
   and an e-mail such as "dados.analista@…" cut "Dados". A wrong cut quietly damages every
   sentence; one question costs a few seconds. The confirmed name only says what to cut: it stays
   in the tab's memory, is never part of the request, and another resume starts over.

3. **JSON in, JSON out.** The request carries the rules, the data as JSON and a strict JSON Schema; the
   answer is validated with zod (`parseRewriteAnswer`), with every size capped. Only sentences the
   resume has can be replaced, by id. The same reader takes an answer pasted back from a chat, so it
   also accepts JSON inside a code fence.
4. **The no-invention guard needs no AI.** `findInventedTerms` compares each new sentence with the
   whole resume as it was read (never sent), using the match's normalization and term groups
   (ADR 0003): a number (decimals, sums of money and spelled-out numbers included), a known term
   whose group the resume does not have ("Tableau"), or a capitalized name or acronym away from the
   start of a sentence is flagged. A synonym ("planilhas" for "Excel"), a glued spelling ("PowerBI") or a
   new word order is not. The person sees the warning beside the sentence before accepting it. It
   catches what is likely new, not all of it: a new lowercase word that is not a known term passes.
5. **Two free paths.**
   - **Copy the prompt.** No account: the page copies the rules and the data, the person pastes them
     into the chat they already use and pastes the answer back. The screen says that the chat's own
     terms apply (free Gemini, for instance, may train on the text and have people read it).
   - **Sign in with OpenRouter**, by OAuth PKCE. No app to register and no secret of ours. The sign-in
     runs in a small window so the page keeps the resume in memory; the window comes back to this
     site with the code and hands it over on a `BroadcastChannel`, checked against a random `state`.
     OpenRouter's guide only promises to send the code back, so the state rides in the callback
     address itself (`?s=…`). The page does not watch for the window being closed: once the window
     visits a sign-in page that isolates itself (Google's does), the browser reports it as closed
     while the person is still signing in. "Cancelar" and the ten-minute limit end a sign-in instead.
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
