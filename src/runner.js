// One disposable worker per active file bounds peak memory and makes synchronous parsing cancellable.
export function run(data, signal, onProgress) {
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
      if (data.progress !== undefined) onProgress(data.progress);
      else if (data.error) finish(reject, Error(data.error));
      else if (data.blob) finish(resolve, data);
    };
    worker.onerror = () =>
      finish(
        reject,
        Error('Conversion worker stopped. Try a smaller file or update your browser.')
      );
    worker.postMessage(data);
  });
}
