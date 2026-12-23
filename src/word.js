import { DOMParser } from '@xmldom/xmldom';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
export const escapeXML = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function wordFile(text) {
  const ns = 'http://schemas.openxmlformats.org/';
  const body = text
    .split('\n')
    .map(
      (line) =>
        '<w:p><w:r><w:t xml:space="preserve">' +
        escapeXML(line).replaceAll('\t', '</w:t><w:tab/><w:t xml:space="preserve">') +
        '</w:t></w:r></w:p>'
    )
    .join('');
  return zipSync({
    '[Content_Types].xml': strToU8(
      `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`
    ),
    '_rels/.rels': strToU8(
      `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`
    ),
    'word/document.xml': strToU8(
      `<w:document xmlns:w="${ns}wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`
    ),
  });
}
export function readDocx(bytes) {
  const xml = unzipSync(bytes, {
    filter: (f) => f.name === 'word/document.xml' && f.originalSize < 40000000,
  })['word/document.xml'];
  if (!xml) throw Error('Invalid DOCX');
  const doc = new DOMParser().parseFromString(strFromU8(xml), 'application/xml');
  return Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) =>
    Array.from(
      p.getElementsByTagNameNS('*', '*'),
      (el) => ({ t: el.textContent, tab: '\t', br: '\n', cr: '\n' })[el.localName] || ''
    ).join('')
  ).join('\n');
}
// Word 97–2003 stores runs of compressed and UTF-16 characters in a CLX piece table.
export async function readDoc(bytes) {
  const { default: CFB } = await import('cfb');
  const container = CFB.read(bytes, { type: 'array' });
  function stream(name) {
    const data = Uint8Array.from(CFB.find(container, name).content);
    return new DataView(data.buffer, data.byteOffset, data.byteLength);
  }
  const doc = stream('WordDocument'),
    flags = doc.getUint16(10, true);
  if (flags & 0x100 || doc.getUint16(2, true) < 0xc1) throw Error('Unsupported DOC');
  const table = stream(flags & 0x200 ? '1Table' : '0Table');
  let start = doc.getUint32(418, true);
  while (table.getUint8(start) === 1) start += 3 + table.getUint16(start + 1, true);
  if (table.getUint8(start) !== 2) throw Error('Invalid CLX');
  const count = (table.getUint32(start + 1, true) - 4) / 12;
  if (!Number.isInteger(count) || count > 200000) throw Error('Invalid pieces');
  start += 5;
  const end = doc.getUint32(76, true);
  let text = '';
  for (let i = 0; i < count; i++) {
    const pos = table.getUint32(start + 4 * i, true);
    if (pos >= end) break;
    const size = Math.min(end, table.getUint32(start + 4 * i + 4, true)) - pos;
    const fc = table.getUint32(start + 4 * (count + 1) + 8 * i + 2, true);
    const compact = fc & 0x40000000,
      offset = (fc & 0x3fffffff) / (compact ? 2 : 1);
    const data = new Uint8Array(doc.buffer, doc.byteOffset + offset, size * (compact ? 1 : 2));
    text += new TextDecoder(compact ? 'windows-1252' : 'utf-16le').decode(data);
  }
  return text.replace(/\x13[^\x14\x15]*\x14/g, '').replaceAll('\x07', '\t');
}
