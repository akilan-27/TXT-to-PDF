import { ext, inputs } from './formats.js';
const active = new Set();
export const urls = {
  create(blob) {
    const url = URL.createObjectURL(blob);
    active.add(url);
    return url;
  },
  remove(url) {
    if (active.delete(url)) URL.revokeObjectURL(url);
  },
  clear() {
    active.forEach(urls.remove);
  },
};
if (typeof window !== 'undefined')
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) urls.clear();
  });
export function validateFile(file, count) {
  if (!inputs.includes(ext(file.name)) || !file.name.includes('.')) return 'Unsupported file type.';
  if (!file.size) return 'Choose a non-empty file.';
  if (file.size > 25 * 1024 ** 2) return 'File exceeds the 25 MB limit.';
  if (count >= 10) return 'Maximum 10 files per batch.';
}
export function validateBytes(bytes, f) {
  const starts = (...items) => items.every((x, i) => bytes[i] === x);
  const binary = starts(208, 207, 17, 224, 161, 177, 26, 225);
  const zipped = starts(80, 75, 3, 4);
  const expected = {
    doc: binary,
    xls: binary,
    docx: zipped,
    xlsx: zipped,
    ods: zipped,
    pdf: starts(37, 80, 68, 70, 45),
    jpg: starts(255, 216, 255),
    png: starts(137, 80, 78, 71, 13, 10, 26, 10),
    webp: starts(82, 73, 70, 70) && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP',
  };
  if (!(
    expected[f] ??
    (!Object.values(expected).some(Boolean) && !bytes.subarray(0, 512).includes(0))
  ))
    throw Error('File contents do not match the .' + f + ' extension.');
}
export function guardOffice(bytes, f, unzip) {
  let total = 0,
    count = 0,
    found = false;
  const target = { xlsx: 'xl/workbook.xml', docx: 'word/document.xml', ods: 'content.xml' }[f];
  if (!target) return;
  // Read central-directory metadata without extracting entries.
  unzip(bytes, {
    filter(entry) {
      total += entry.originalSize;
      if (!Number.isSafeInteger(total) || total > 150 * 1024 ** 2 || ++count > 10000)
        throw Error('Office archive exceeds the 150 MB or 10,000 entry limit.');
      if (entry.name === target) found = true;
      return false;
    },
  });
  if (!found) throw Error('Invalid ' + f.toUpperCase() + ' archive.');
}
