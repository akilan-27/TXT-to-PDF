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
- Spreadsheet conversions default to displayed values on the first sheet. Select All sheets to keep separate tabs in workbook exports or labeled sections in other formats. Formulas, styles and cell types are not retained. Text becomes rows separated by newlines and columns separated by tabs. Potential formula prefixes in delimited exports are escaped.
- PDF image output renders at 2× scale with one file per page. Multiple pages are zipped. Browser image encoders may remove metadata.
- Up to 10 files per batch and 25 MiB per file. Additional limits apply to decoded text, worksheet area, page count and image dimensions. Very large or heavily compressed files can exhaust browser memory. Use trusted files.

## Workflow shortcuts

Use Ctrl/Command + K to search input formats. Choose an output to open a bookmarkable page such as /pdf-to-word. The Vite production build creates a static directory per pair. Host dist at the site root with directory indexes enabled.

Conversion options apply across the batch. PDF selections accept comma-separated numbers and ranges in document order, up to 60 image pages or 500 text pages. JPEG and WebP quality defaults to 93%. Changing options clears previous results. Cancel stops a file and allows the next one to run.

Use a modern browser with module workers and OffscreenCanvas. Up to three disposable workers process files concurrently. Browsers without OffscreenCanvas use a main-thread fallback with less responsive cancellation. Progress tracks processing stages and pages, not estimated time. Larger conversions can still exhaust memory.

## Project layout

- src/main.js handles selection, validation, the conversion queue and downloads.
- src/formats.js defines the available routes and user-facing limitations.
- src/convert.js loads PDF.js, jsPDF and SheetJS on demand.
- src/word.js reads DOC and DOCX and creates Open XML documents.

Created by Akilan R · MIT

## Testing and deployment

Run `npm test` for Vitest. After `npm run build`, run `npx playwright install chromium` and `npm run e2e` for the browser suite. Set CHROME_BIN to use a local Chromium executable. Tests include first-paint theme persistence, keyboard navigation, sample conversions, offline reload, accessibility scans, cancellation and ZIP downloads.

The Vite build creates static pages, robots.txt, sitemap.xml and a versioned service worker in dist. The canonical origin is set in src/metadata.js. Vercel serves security headers from vercel.json. Changing the pre-paint script requires updating its CSP hash. The build checks that the hash matches.

### Manual checks

1. Select dark mode and reload /pdf-to-word. Press Ctrl or Command + K, search for TXT, press Enter and choose PDF. Check the route, badges and keyboard focus.
2. On /pdf-to-jpg choose the PDF sample. Select page 2 under Conversion options, convert and open the downloaded image. Clear the queue, then try both pages and verify the ZIP.
3. Wait for Offline ready, disconnect, reload and convert a sample. The service worker caches application assets only. File inputs and results are never persisted by the app.
4. Try a mixed batch, cancel one item and retry it. Download the ZIP and check the results. Test with a large input on the intended device before relying on throughput.

The signature checks and Office size checks reject common malformed inputs and declared expansion above 150 MiB or 10,000 entries. They cannot guarantee safe handling of every damaged file. Automated accessibility checks cover selected screens and do not certify WCAG compliance.

## Interactive controls and motion

Select a document in the stack to open its output formats. On a specific conversion page, select either file icon to change the pair. The center arrows reverse compatible pairs. The URL, file filter and sample follow the selected direction.

Use the header pause button to turn off animations on this device. Filefold also respects the system reduced-motion preference. Pointer tilt is limited to fine mouse input. The effects use CSS, browser animations and inline SVGs without external animation services. Conversion progress follows worker events.

To check the interactions, open /pdf-to-word, reverse the direction and use Back. Add two samples and remove one while checking the remaining controls. Test a drop over the button, toggle conversion options quickly and switch themes. Reload after pausing motion and check both keyboard and touch selection.
