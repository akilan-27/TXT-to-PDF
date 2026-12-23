import { test, expect, vi } from 'vitest';
import { validateFile, validateBytes, urls, guardOffice } from '../src/safety.js';
import { inputs, pageNumbers } from '../src/formats.js';
import { unzipSync, zipSync } from 'fflate';
test('batch limits and supported extensions', () => {
  expect(inputs).toHaveLength(13);
  const file = { size: 25 * 1024 ** 2, name: 'example.jpg', type: 'image/jpeg' };
  expect(validateFile(file, 9)).toBeUndefined();
  expect(validateFile(file, 10)).toMatch(/10 files/);
  expect(validateFile({ ...file, size: file.size + 1 }, 0)).toMatch(/25 MB/);
  expect(validateFile({ ...file, name: 'example.exe' }, 0)).toMatch(/Unsupported/);
  expect(pageNumbers('1, 3-5', 5, 60)).toEqual([1, 3, 4, 5]);
});
test('reject incorrectly labeled binaries and oversized ZIP declarations', () => {
  expect(() => validateBytes(new Uint8Array(10), 'pdf')).toThrow();
  const zip = zipSync({ 'word/document.xml': new Uint8Array(1) });
  guardOffice(zip, 'docx', unzipSync);
  const oversized = (_, opts) =>
    opts.filter({ name: 'word/document.xml', originalSize: 160 * 1024 ** 2 });
  expect(() => guardOffice(zip, 'docx', oversized)).toThrow(/150 MB/);
});
test('URL cleanup handles repeated removal and clear', () => {
  const spy = vi.spyOn(URL, 'revokeObjectURL');
  const one = urls.create(new Blob()),
    two = urls.create(new Blob());
  urls.remove(one);
  urls.remove(one);
  urls.clear();
  expect(spy.mock.calls).toEqual([[one], [two]]);
  spy.mockRestore();
});
