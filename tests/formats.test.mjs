import test from 'node:test';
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
