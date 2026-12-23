import { convert, archive } from './convert';
self.onmessage = async ({ data }) => {
  try {
    if (data.archive) {
      postMessage({ blob: await archive(data.archive) });
      return;
    }
    const { buffer, from, to, options, fileId } = data;
    const progress = (percent) =>
      postMessage({
        fileId,
        percent,
        stage: percent < 20 ? 'parsing' : percent < 90 ? 'converting' : 'packaging',
      });
    progress(5);
    const result = await convert(buffer, from, to, options, progress);
    progress(98);
    postMessage(result);
  } catch (e) {
    postMessage({
      error: e.userMessage || 'Cannot read this file. Check its format and remove any password.',
    });
  }
};
