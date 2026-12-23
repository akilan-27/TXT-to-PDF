export const images = ['png', 'jpg', 'webp'];
export const sheets = ['xlsx', 'xls', 'ods', 'csv', 'tsv'];
export const docs = ['txt', 'md', 'docx', 'pdf', 'html', ...sheets];
export const inputs = [...docs.filter((x) => x !== 'html'), 'doc', ...images];
export const ext = (name) =>
  name
    .toLowerCase()
    .split('.')
    .pop()
    .replace(/^jpeg$/, 'jpg');
export function outputs(from) {
  return (
    images.includes(from) ? [...images, 'pdf'] : from === 'pdf' ? [...docs, ...images] : docs
  ).filter((x) => x !== from);
}
export function note(from, to) {
  if (images.includes(from)) return 'Single image · metadata may be removed';
  if (images.includes(to)) return 'One image per page · multiple pages download as a ZIP';
  if (from === 'pdf') return 'Selectable text only · no OCR or original layout';
  if (sheets.includes(from)) return 'First worksheet only · displayed values without formulas';
  return 'Text content only · formatting and embedded images are omitted';
}
export const label = (f) =>
  ({ docx: 'Word (DOCX)', doc: 'Word (DOC)', xlsx: 'Excel (XLSX)', xls: 'Excel (XLS)' })[f] ||
  f.toUpperCase();
const slug = (f) => ({ docx: 'word', xlsx: 'excel' })[f] || f;
export const route = (a, b) => '/' + slug(a) + '-to-' + slug(b);
export const pairs = inputs.flatMap((a) => outputs(a).map((b) => [a, b]));
export const title = (a, b) => label(a) + ' to ' + label(b);
export function pageNumbers(raw, total, limit) {
  const chosen = new Set();
  function invalid(message) {
    throw Object.assign(Error(message), { userMessage: message });
  }
  for (const token of (raw?.trim() || '1-' + total).split(',')) {
    const m = token.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const start = Number(m?.[1]),
      end = Number(m?.[2] || start);
    if (!start || end < start || end > total)
      invalid('Enter pages from 1 to ' + total + ', for example 1, 3-5.');
    for (let i = start; i <= end; i++) {
      chosen.add(i);
      if (chosen.size > limit) invalid('Select up to ' + limit + ' pages.');
    }
  }
  return [...chosen].sort((a, b) => a - b);
}
