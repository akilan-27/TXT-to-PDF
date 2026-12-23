import { validateBytes } from './safety';
export async function schedule(items, handle) {
  let next = 0;
  const slots = Math.min(navigator.hardwareConcurrency || 2, 3, items.length);
  await Promise.all(
    Array.from({ length: slots }, async () => {
      while (next < items.length) await handle(items[next++]);
    })
  );
}
export async function run(data, signal, onProgress) {
  let transfer = [];
  if (data.file) {
    const buffer = await data.file.arrayBuffer();
    validateBytes(new Uint8Array(buffer), data.from);
    signal.throwIfAborted();
    if (typeof OffscreenCanvas === 'undefined' || !OffscreenCanvas.prototype.convertToBlob) {
      const { convert } = await import('./convert');
      const result = await convert(data.file, data.from, data.to, data.options, (value) => {
        signal.throwIfAborted();
        onProgress(value, 'converting');
      });
      signal.throwIfAborted();
      return result;
    }
    transfer = [buffer];
    data = { ...data, file: undefined, buffer };
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    const finish = (fn, value) => {
      worker.terminate();
      signal.removeEventListener('abort', abort);
      fn(value);
    };
    const abort = () => finish(reject, new DOMException('Cancelled', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      if (data.percent !== undefined) onProgress(data.percent, data.stage);
      else if (data.error) finish(reject, Error(data.error));
      else if (data.blob) finish(resolve, data);
    };
    worker.onerror = () =>
      finish(
        reject,
        Error('Conversion worker stopped. Try a smaller file or update your browser.')
      );
    worker.postMessage(data, transfer);
  });
}
