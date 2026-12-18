# Security policy

Raio-X do Currículo makes one promise above all: **your resume never leaves your browser**, except
in the AI call you turn on yourself, sent straight to the provider you picked. If you found a way to
break that promise, or any other security flaw, please tell us privately before telling anyone else.

## Reporting a vulnerability

1. Use **"Report a vulnerability"** in the repository's
   [Security tab](https://github.com/victorsestrem/raio-x-curriculo/security). Only you and the
   maintainers can see the report.
2. If the button is not there, open an
   [issue](https://github.com/victorsestrem/raio-x-curriculo/issues) asking for a private channel,
   **with no details of the flaw**.

Include steps to reproduce. If a file is needed, use a **made-up** resume. Never send a real resume,
yours or anyone else's, and never send an API key. Maintainers answer as soon as they can.

## In scope

- Any way resume data leaves the tab other than the AI call the user turned on: network requests,
  links, forms, workers, caches, or storage that outlives the session without the user's consent.
- An AI key leaving the browser for anywhere other than the provider the user chose, or being stored
  when the user did not ask for it.
- Text from a resume or a job description turning into code on the page (HTML or script injection).
- A gap in the page's Content-Security-Policy (in [`index.html`](index.html)).
- A compromised or unpinned dependency or GitHub Action in this repository.

## Out of scope

- Browser extensions, an infected computer, or someone with access to your device: they can see
  anything on screen, on any site.
- GitHub Pages itself and the AI providers' own services: report those to GitHub or to the provider.
- A wrong score or a missed requirement: that is a regular bug, so open an
  [issue](https://github.com/victorsestrem/raio-x-curriculo/issues) with made-up data.

## Supported versions

Only the version currently published at
[victorsestrem.github.io/raio-x-curriculo](https://victorsestrem.github.io/raio-x-curriculo/)
receives fixes.
