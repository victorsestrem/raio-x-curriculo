# ADR 0004 — ATS readability checks without a score

- **Status:** accepted
- **Date:** 2026-12-21

## Context

An applicant tracking system (ATS) turns a resume file into fields. When the layout gets in the way,
text ends up in the wrong field or is lost. The app should tell the user what in _their_ file may
cause that, and how to fix it, without AI.

There is no single "ATS". Each vendor parses its own way, most do not publish how, and some handle
what others trip on. So the checks look at the file, not at a simulated ATS, and the screen says
"may be read wrong", never "will be rejected".

What vendors do publish (read on 2026-12-21):

| Topic                       | Greenhouse [1]                    | Gupy [2] [3]                            | Textkernel [4] [5]                                 |
| --------------------------- | --------------------------------- | --------------------------------------- | -------------------------------------------------- |
| Columns                     | listed as a cause of partial read | asks for one column; text may mix       | reading straight across mixes columns; they fix it |
| Tables                      | "complex" ones are a cause        | —                                       | —                                                  |
| Text in images              | files uploaded as images fail     | images are not imported                 | scans need OCR, a paid option                      |
| Section titles              | unclear sections are a cause      | asks for a title on each section        | —                                                  |
| Dates                       | —                                 | asks for month and year, beside the job | —                                                  |
| Contact in header or footer | listed as a cause                 | —                                       | —                                                  |

Where the table has a dash, the page does not mention the topic. Those points, and anything about
length, are our caution, not a vendor's statement.

## Decision

1. **Readers measure, the domain judges.** The `ResumeParser` port returns a `ReadDocument`: the
   lines plus typed layout signals (`src/domain/ats/document.ts`). A PDF gives, per page, the amount
   of text, whether it is set in two columns and whether it draws an image. A Word file gives counts
   of tables, of tables used as columns, and of images.
2. **Eight checks, each a pure function** that returns one finding: a status (`problem`, `warning`,
   `ok`, `not-applicable`), a code, and the number or the quote behind it.

   | Check         | Problem                                      | Warning                                                                | Not applicable          |
   | ------------- | -------------------------------------------- | ---------------------------------------------------------------------- | ----------------------- |
   | `images`      | no text at all; a page that is only an image | an image next to text; a page with little or no text                   | no time to look         |
   | `columns`     | two columns, or a table used as columns      | —                                                                      | Word with no such table |
   | `tables`      | —                                            | any table (Word)                                                       | PDF                     |
   | `contact`     | neither e-mail nor phone in the text         | one of them missing                                                    | no text                 |
   | `sections`    | no known section title                       | no experience or education; unknown titles in capitals                 | no text                 |
   | `dates`       | no date in experience or education           | two-digit years; "mar/2021" mixed with "03/2021"; jobs with years only | no dated section        |
   | `pages`       | —                                            | more than 2                                                            | Word                    |
   | `text-volume` | —                                            | under 50 or over 1,200 words                                           | no text                 |

3. **What cannot be seen is never `ok`.** It is `not-applicable`, listed apart on the screen, with
   the format to send if the user wants it checked.
4. **No ATS score.** A number would claim a precision nobody has: the vendors differ, and we cannot
   test against them. The only score in the product is the match with the job (ADR 0003).
5. **A PDF made of images is explained, not just refused.** `ParseResume` still answers
   `image-only`, now with the document it read, so the same card tells the user what is wrong.
6. **Columns are found by position.** A page has two columns when at least five lines start at the
   same x, one under the other, and at least five other lines beside them end before that x. A date
   at the right margin continues the line of its job title, so it is not a column. List markers
   drawn apart from their text, and labels with a value beside them, do not count as lines. A page
   with more than 20,000 pieces of text is not measured, and the check says so.
7. **Looking for images is bounded.** pdf.js only reveals images by listing a page's drawing
   commands, which also decodes them. That runs after all the text is read, for at most 30% of the
   time left, and skips pictures over 16 million pixels. If it fails or runs out of time, the resume
   is still read and the check says it did not look.

## What the checks do not see

- **Word:** columns set in the page layout, and headers and footers. mammoth leaves both out of its
  output. Contact details that exist only in a Word header are therefore reported as missing, and the
  fix says so. Text boxes are not reported on their own.
- **PDF:** tables (in a PDF they are only text and lines) and columns written row by row, left cell
  then right cell. Side columns with fewer than five lines are not reported. A picture over the pixel
  limit is not noticed; if it is a whole page, the page is still reported as having no text.
- **Titles** we do not know are only noticed in capitals, because in normal case they look like any
  short line. Capital lines near a date are taken for a company or a job title.
- **Dates:** a job without a date that comes after a dated one is not told apart from its text.
- The 2-page and the word limits are judgment calls, kept as named constants.
- **Jobs with years only** are a caution. The one source that asks for month and year is Brazilian
  (Gupy); we found no vendor saying the same about American resumes.
- Fonts, colors, reading order inside a page and file size are not checked.

## Sources

1. Greenhouse Support, [Unsuccessful resume parse](https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse)
2. Gupy, [Boas práticas para o seu currículo na Gupy](https://www.gupy.io/blog-do-emprego/boas-praticas-curriculo-gupy)
3. Gupy, [Preenchimento de currículo com o uso de arquivo](https://www.gupy.io/blog-do-emprego/preenchimento-de-curriculo)
4. Textkernel, [Improving extraction from column resumes](https://textkernel.com/learn-support/blog/improving-extraction-from-column-resumes)
5. Textkernel, [Resume Parser: getting started](https://developer.textkernel.com/tx-platform/v9/resume-parser/overview/getting-started/)
