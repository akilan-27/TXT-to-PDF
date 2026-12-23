import { test } from 'vitest';
import assert from 'node:assert/strict';
import { inputs, outputs, ext } from '../src/formats.js';
import { wordFile } from '../src/word.js';
import { unzipSync, strFromU8 } from 'fflate';
test('conversion matrix excludes identity and legacy DOC writes', () => {
  assert.equal(ext('Photo.JPEG'), 'jpg');
  for (const f of inputs) {
    assert(!outputs(f).includes(f));
    assert(!outputs(f).includes('doc'));
    assert(outputs(f).length);
  }
});
test('Word output escapes XML and creates a paragraph per line', () => {
  const xml = strFromU8(unzipSync(wordFile('A & B\n<ok>'))['word/document.xml']);
  assert.match(xml, /A &amp; B/);
  assert.match(xml, /&lt;ok&gt;/);
  assert.equal(xml.match(/<w:p>/g).length, 2);
});
import { pageNumbers, pairs, route, title } from '../src/formats.js';
import { readDocx } from '../src/word.js';
test('all pairs have unique public addresses', () => {
  assert.equal(new Set(pairs.map((p) => route(...p))).size, 103);
  assert.equal(route('pdf', 'docx'), '/pdf-to-word');
  assert.equal(title('docx', 'pdf'), 'Word (DOCX) to PDF');
});
test('page ranges are sorted, unique and bounded', () => {
  assert.deepEqual(pageNumbers('3, 1-2,2', 3, 3), [1, 2, 3]);
  assert.deepEqual(pageNumbers('', 2, 2), [1, 2]);
  for (const raw of ['0', '4', '2-1', '1,', '1-3', 'x'])
    assert.throws(() => pageNumbers(raw, 3, 2));
});
test('Word extraction works without browser DOM', () => {
  assert.equal(readDocx(wordFile('Hello & <world>\nsecond line')), 'Hello & <world>\nsecond line');
});
