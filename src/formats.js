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
