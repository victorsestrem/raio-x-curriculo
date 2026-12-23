# ADR 0006 — AI rewrite: free, shown before it goes, never inventing

- **Status:** accepted
- **Date:** 2026-12-21

## Context

The rewrite turns each bullet into _action + what was done + result_ and writes a three-line summary
for the job. It is the first feature that sends the resume out of the browser, so it has to be
optional, free, and use the person's own account: the project has no server and no API key of its
own, and never will. Phase 6 was split in two (decision of 2026-12-21): **6a**, free paths only;
**6c**, keys pasted from other providers. Contact details in known shapes are taken out, and the
person sees exactly what goes before it goes (decision of 2026-12-23, "1 mostrar"); nothing promises
that a name or an address never goes.

## Decision

1. **A port, not a vendor.** `LlmProvider` (`src/application/ports/llm-provider.ts`) takes rules, data
   and a JSON Schema and returns text; `LlmConnector` signs the person in and returns a provider. The
   use case (`src/application/rewrite-resume.ts`) owns the request and reads the answer. Phase 6c adds
   adapters, not use cases.
2. **What goes out: a list of allowed fields, a narrow sweep, and the person's own eyes.**
   `buildRewriteSource` (`src/domain/rewrite/`) sends only the summary, each job's position, company,
   dates and bullets, the courses and the skills; never the header nor text the reader could not
   place. `scrubOutgoingText` then takes out only what has an unmistakable shape: e-mails (also with
   "＠", "%40" or "(at)"), phones in known shapes (international with "+", Brazilian with area code
   or with a dash, US 3-3-4), CPF, RG and CEP, and links (a URL, a domain with a path, or a domain
   after a contact label). A number with thousands separators, a list of years and a bare domain in
   a sentence ("Booking.com", "Three.js") stay, and so do terms with a slash ("CI/CD"). The job ad
   goes through the same sweep, folded and not editable, for the person to check. The words of the
   name field are cut where they appear as a name, however typed.

   **Shown, not guessed by rule.** Three audits in a row found the rule-based cuts failing both
   ways: the name guess took "Analista de Dados" for a name, the street rule cut "Gerente da loja da
   Avenida Paulista, responsável por 12 vendedores." down to "Gerente da loja da", and the handle rule
   cut "orgânico" after "Instagram". Each new rule fixed one leak and opened another way to damage
   good sentences, and none could promise that a name or an address never goes. So the streets,
   cities, handles and dates rules were deleted, and the AI box works in two steps: "Ver o que vai
   para a IA" opens the name field (filled in with the name read, or a guess from the header; empty
   is allowed) and the exact text, section by section, each piece editable, with a line saying what
   was taken out ("Tiramos: Ana, Souza, 1 e-mail") and the job ad folded below. "Reescrever com a
   OpenRouter" and "Copiar o pedido" exist only in that step: using one is the confirmation. The
   preview, the request and the text to paste are built from the same object (`RewritePreview`), and
   a unit test proves they are equal, before and after edits. Edits change only what goes to the AI,
   never the resume nor the download; another resume or job starts over and drops them. A piece the
   person edited stays as typed when the name field changes later: the field shows it, and what the
   screen shows is what goes.

   **The risk that remains** is a person who confirms without reading: an address, a neighborhood
   or a name the field does not hold then goes to the AI. The screen says what is taken out and
   asks to check the rest, and no screen, README or ADR promises more than that. A personal data
   heading counts only with a capital and no final period, so a sentence broken before "dados
   pessoais." keeps the next job; an all-lowercase heading falls into the section above, where the
   preview shows it.

3. **JSON in, JSON out.** The request carries the rules, the data as JSON and a strict JSON Schema; the
   answer is validated with zod (`parseRewriteAnswer`), with every size capped. Only sentences the
   resume has can be replaced, by id: a sentence stays tied to its bullet even when the bullet was
   edited in the preview, and a bullet emptied there gets no suggestion. The same reader takes an answer pasted back from a chat, so it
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
   accepted sentences; the download uses that resume too, with the name and contact details in it.
8. **Content-Security-Policy.** `connect-src` now lists only `https://openrouter.ai`. Phase 6c adds
   each provider when its adapter lands.

## Consequences

- The resume leaves the browser only after the person saw the text and clicked "Reescrever com a
  OpenRouter", and only to OpenRouter. The copy path sends nothing: the person does.
- The model list will age. `data_collection: "deny"` keeps the privacy promise when it does; an empty
  list shows as "no free model available", not as a leak.
- Phase 6c (Groq, Anthropic, OpenAI and paid Gemini with a pasted key) reuses the port, the request,
  the guard and the review screen; it only adds adapters, the key field and their CSP entries.
