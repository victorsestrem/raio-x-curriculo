# ADR 0005 — Word and PDF files, made in the browser

- **Status:** accepted
- **Date:** 2026-12-21

## Context

The user downloads the resume that was read, in the Brazilian (BR) or American (US) format, as Word
and as PDF. The file has to open anywhere, keep every accent, be text an applicant tracking system
can read, and hold only what is in the original. It is built in the browser: the page's
Content-Security-Policy does not even let it fetch a font from its own site.

## Decision

1. **One layout, two pens.** `buildResumeDocument` (`src/domain/export/`) is a pure function that
   turns the resume into a list of blocks: name, contact, section title, entry, dates, paragraph,
   bullet. The two adapters behind the `DocumentExporter` port only draw that list, so Word and PDF
   always say the same thing. One column, no table, no image, contact in the body.
2. **docx for Word, pdfmake with Roboto for PDF.** The comparison is below.
3. **Loaded on demand.** The download card comes with the first resume, and each library with the
   first click on its button. The entry page grows by about 2.6 KB gzipped, most of it reading rules.
4. **The font travels inside a script**, in base64, because the CSP has no `connect-src` for our own
   site. Roboto is under the SIL Open Font License 1.1, and only the letters used go into the PDF.

### PDF: the comparison

Measured on 2026-12-21 with the same made-up resume; each PDF was read back with pdf.js.

|                             | pdf-lib + standard Helvetica | pdf-lib + fontkit + Roboto | **pdfmake + Roboto** |
| --------------------------- | ---------------------------- | -------------------------- | -------------------- |
| Download, gzipped           | 178 KB                       | 735 KB                     | **542 KB**           |
| Portuguese, "•", "–"        | same text back               | same text back             | same text back       |
| "Łukasz Dvořák", "≥"        | **throws** on "Ł"            | same text back             | same text back       |
| Line wrap and page breaks   | ours to write                | ours to write              | built in             |
| Last release                | 1.17.1, Nov 2021             | 1.17.1, Nov 2021           | 0.3.16, Dec 2026     |
| License                     | MIT                          | MIT                        | MIT                  |
| `npm audit` vulnerabilities | 0                            | 0                          | 0                    |

pdf-lib with a standard font is a third of the size, but a file that fails because of someone's name
is not acceptable, and fixing that makes it the largest option. The weight of pdfmake is paid once,
only by who clicks on "PDF". pdfmake has a `new Function` fallback for old engines; the end-to-end
tests run with the real CSP and see no violation.

## The two formats

The content is never translated, reworded or completed. What changes:

|                | BR                              | US                                                   |
| -------------- | ------------------------------- | ---------------------------------------------------- |
| Section titles | Portuguese                      | English                                              |
| Dates          | `03/2021 – atual`               | `Mar 2021 – Present`                                 |
| Page           | A4                              | Letter                                               |
| Left out       | national ID and taxpayer number | the same, plus age, date of birth and marital status |

What a format leaves out is shown on the screen before the download, with the text.

## Nothing is lost in silence

The reader keeps text it could not place in `unclassified`. **It goes into the file**, rather than
into a warning only: the user expects the file to be their resume, and copying text from a warning is
work we can do for them.

- Text from a section we know goes to the end of that section.
- Text under a title we do not know keeps that title, as written. A few common ones ("Interesses",
  "Voluntariado") are translated like the other titles.
- Text with no title goes to a last section, "Informações Adicionais" or "Additional Information".

As a safety net, `findLostLines` compares the words of the original with the words of the file. A
line with a word that is nowhere is listed on the screen, so the user can check it.

For this to work, the reader itself had to stop losing text. A bullet that wraps in a PDF is now one
bullet again: a line with no marker continues the one above unless it starts something new (a
marker, a dated line, a title). Hyphens at the end of a line are kept, since "front-end" is more
common in a resume than a word split in two. Word files have whole paragraphs, so nothing is joined.

## Known limits

- A word split with a hyphen at the end of a line stays split ("equi-pe").
- Roboto has no emoji, Chinese or some symbols (→, ✓). The PDF leaves them out and the screen says
  which; the Word file keeps them.
- The Word file asks for Arial, which is not embedded. Without it, the computer uses a similar font.
- The original look (colors, photo, columns) is not kept.
- `findLostLines` compares words, not order: a word that is also elsewhere in the file is not noticed.
