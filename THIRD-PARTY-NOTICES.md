# Third-party notices

The code of this project is under the [MIT license](LICENSE). The published page also carries the
work below, each under its own license.

## Font

| Font                      | Copyright                       | License                                                     |
| ------------------------- | ------------------------------- | ----------------------------------------------------------- |
| Roboto Regular and Medium | 2011 The Roboto Project Authors | [SIL Open Font License 1.1](public/licenses/Roboto-OFL.txt) |

Roboto is drawn into the PDF files the app makes. It comes with the `pdfmake` package, unmodified,
and its license is published with the page, at `licenses/Roboto-OFL.txt`. The files you download are
yours: the font's license does not apply to documents made with it.

## Libraries

| Library                                              | Used for      | License      |
| ---------------------------------------------------- | ------------- | ------------ |
| [React](https://github.com/facebook/react)           | the page      | MIT          |
| [zod](https://github.com/colinhacks/zod)             | checking data | MIT          |
| [pdf.js](https://github.com/mozilla/pdf.js)          | reading PDF   | Apache-2.0   |
| [mammoth](https://github.com/mwilliamson/mammoth.js) | reading Word  | BSD-2-Clause |
| [docx](https://github.com/dolanmiu/docx)             | writing Word  | MIT          |
| [pdfmake](https://github.com/bpampuch/pdfmake)       | writing PDF   | MIT          |

The full text of each library's license is in its package (`node_modules/<name>/LICENSE`) and in its
repository. The exact versions are in [`package-lock.json`](package-lock.json).
