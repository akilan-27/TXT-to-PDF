import { images, sheets } from './formats';
import { escapeXML, readDoc, readDocx, wordFile } from './word';
import { zipSync } from 'fflate';
function fail(userMessage) {
  throw Object.assign(new Error(userMessage), { userMessage });
}
const zip = (entries) => new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' });
export async function archive(jobs) {
  const entries = {};
  for (const [i, j] of jobs.entries())
    entries[i + 1 + '-' + j.name.replace(/[\\/]/g, '_')] = new Uint8Array(
      await j.blob.arrayBuffer()
    );
  return zip(entries);
}
function canvas(w, h) {
  if (!w || !h || w * h > 24000000 || Math.max(w, h) > 16000)
    fail('Image dimensions are too large.');
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
async function encode(c, to) {
  const mime = 'image/' + (to === 'jpg' ? 'jpeg' : to);
  const blob = await new Promise((r) => c.toBlob(r, mime, 0.93));
  if (blob?.type !== mime) fail('Your browser cannot encode this image format.');
  return blob;
}
async function readPDF(bytes, to) {
  const pdf = await import('pdfjs-dist');
  const { default: worker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdf.GlobalWorkerOptions.workerSrc = worker;
  const task = pdf.getDocument({
    data: bytes,
    isEvalSupported: false,
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise;
    const pages = [],
      files = {};
    if (doc.numPages > 500 || (images.includes(to) && doc.numPages > 60))
      fail('Split this PDF into fewer pages and try again.');
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      if (images.includes(to)) {
        const viewport = page.getViewport({ scale: 2 });
        const c = canvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
        await page.render({ canvasContext: c.getContext('2d'), viewport }).promise;
        const blob = await encode(c, to);
        c.width = 0;
        if (doc.numPages === 1) return { blob, suffix: to };
        files['page-' + String(i).padStart(3, '0') + '.' + to] = new Uint8Array(
          await blob.arrayBuffer()
        );
      } else {
        const content = await page.getTextContent();
        pages.push(
          content.items.map((item) => (item.str || '') + (item.hasEOL ? '\n' : '')).join('')
        );
      }
      page.cleanup();
    }
    return pages.length ? pages.join('\n\n') : { blob: zip(files), suffix: 'zip' };
  } finally {
    await task.destroy();
  }
}
async function makePDF(text, image) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  if (image) {
    const scale = Math.min(515 / image.width, 762 / image.height);
    const w = image.width * scale,
      h = image.height * scale;
    doc.addImage(image, 'PNG', (595 - w) / 2, (842 - h) / 2, w, h);
  } else {
    doc.setFont('courier');
    doc.setFontSize(11);
    let y = 52;
    for (const raw of text.split('\n')) {
      const line = raw.replaceAll('\t', '    ');
      for (const part of doc.splitTextToSize(line, 510)) {
        if (y > 798) {
          doc.addPage();
          y = 52;
        }
        if (/[^\x20-\x7e]/.test(part)) {
          // Preserve scripts outside the built-in font via browser text shaping.
          const c = canvas(1545, 54),
            ctx = c.getContext('2d');
          ctx.font = '33px sans-serif';
          ctx.fillText(part, 0, 38, 1545);
          doc.addImage(c, 'PNG', 40, y - 12, 515, 18);
        } else doc.text(part, 40, y);
        y += 17;
      }
    }
  }
  return doc.output('blob');
}
async function workbook(bytes, from) {
  const XLSX = await import('@e965/xlsx');
  if (from === 'xls') XLSX.set_cptable(await import('@e965/xlsx/dist/cpexcel.full.mjs'));
  const plain = ['csv', 'tsv'].includes(from);
  const book = XLSX.read(plain ? new TextDecoder().decode(bytes) : bytes, {
    type: plain ? 'string' : 'array',
    sheets: 0,
    raw: true,
    ...(plain && { FS: from === 'csv' ? ',' : '\t' }),
  });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet?.['!ref']) fail('The first sheet is empty.');
  const { e } = XLSX.utils.decode_range(sheet['!ref']);
  if ((e.c + 1) * (e.r + 1) > 1000000) fail('Use a smaller worksheet.');
  return XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: true,
  });
}
async function writeSheet(rows, to) {
  const XLSX = await import('@e965/xlsx');
  const delimited = ['csv', 'tsv'].includes(to);
  if (delimited)
    rows = rows.map((row) =>
      row.map((v) => (/^[\s]*[=+@-]/.test(v) && !Number.isFinite(Number(v)) ? "'" + v : v))
    );
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  if (delimited)
    return '\ufeff' + XLSX.utils.sheet_to_csv(sheet, { FS: to === 'csv' ? ',' : '\t' });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Sheet1');
  return XLSX.write(book, { type: 'array', bookType: to });
}
export async function convert(file, from, to) {
  if (images.includes(from)) {
    const img = await createImageBitmap(file);
    const c = canvas(img.width, img.height),
      ctx = c.getContext('2d');
    if (to === 'jpg') {
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(img, 0, 0);
    img.close();
    return {
      blob: to === 'pdf' ? await makePDF(null, c) : await encode(c, to),
      suffix: to,
    };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text, rows, data;
  if (from === 'pdf') {
    const result = await readPDF(bytes, to);
    if (typeof result !== 'string') return result;
    text = result;
  } else if (from === 'doc') text = await readDoc(bytes);
  else if (from === 'docx') text = readDocx(bytes);
  else if (sheets.includes(from)) {
    rows = await workbook(bytes, from);
    text = rows.map((row) => row.join('\t')).join('\n');
  } else text = new TextDecoder().decode(bytes);
  text = text.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f]/g, '');
  if (!text.trim()) fail('No readable text found. For scanned PDFs, choose an image output.');
  if (text.length > 2000000 || (to === 'pdf' && text.length > 200000))
    fail('Too much text. Split the document into smaller files.');
  if (to === 'pdf') data = await makePDF(text);
  else if (to === 'docx') data = wordFile(text);
  else if (sheets.includes(to))
    data = await writeSheet(rows || text.split('\n').map((line) => line.split('\t')), to);
  else if (to === 'html')
    data =
      '<!doctype html><meta charset="utf-8"><title>Filefold</title><pre style="white-space:pre-wrap">' +
      escapeXML(text) +
      '</pre>';
  else data = text;
  return { blob: data instanceof Blob ? data : new Blob([data]), suffix: to };
}
