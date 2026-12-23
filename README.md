# Filefold

A local file converter built with Vite and JavaScript. Choose files or drag them onto the page, select a target for each, then download individual results or a ZIP. Runs in modern browsers. No conversion API, account, or uploaded files.

## Run

Use Node.js 22.13+ or 24 and npm.

```sh
npm ci
npm run dev
```

Run `npm test` for unit tests, `npm run lint` for formatting checks and `npm run build` to generate the static site in `dist`. Serve the build with `npm run preview`. On Vercel use the Vite preset and dist output.

## Supported conversions

| Source | Targets, excluding the original format |
| --- | --- |
| TXT, MD, DOC (Word 97–2003), DOCX, XLS, XLSX, CSV, TSV, ODS | TXT, MD, DOCX, PDF, HTML, XLS, XLSX, CSV, TSV, ODS |
| PDF | All targets above plus JPG, PNG and WebP |
| JPG/JPEG, PNG, WebP | JPG, PNG, WebP and PDF |

## Fidelity and limits

- Word and selectable PDF text become plain paragraphs. No OCR, embedded media, exact layout, or password support. DOC is input only. Legacy compressed Word text assumes Windows-1252.
- Markdown is handled as plain source. HTML export escapes the text. Non-ASCII PDF lines are rendered as images using installed fonts.
- Spreadsheet conversions use displayed values on the first sheet. Formulas, styles and cell types are not retained. Text becomes rows separated by newlines and columns separated by tabs. Potential formula prefixes in delimited exports are escaped.
- PDF image output renders at 2× scale with one file per page. Multiple pages are zipped. Browser image encoders may remove metadata.
- Up to 10 files per batch and 25 MiB per file. Additional limits apply to decoded text, worksheet area, page count and image dimensions. Very large or heavily compressed files can exhaust browser memory. Use trusted files.

## Project layout

- src/main.js handles selection, validation, the conversion queue and downloads.
- src/formats.js defines the available routes and user-facing limitations.
- src/convert.js loads PDF.js, jsPDF and SheetJS on demand.
- src/word.js reads DOC and DOCX and creates Open XML documents.

Created by Akilan R · MIT
