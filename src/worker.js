import { convert, archive } from './convert';
self.onmessage = async ({ data }) => {
  try {
    if (data.archive) {
      postMessage({ blob: await archive(data.archive) });
      return;
    }
    const { file, from, to, options } = data;
    const progress = (value) => postMessage({ progress: value });
    progress(5);
    postMessage(await convert(file, from, to, options, progress));
  } catch (e) {
    console.warn(e);
    postMessage({
      error: e.userMessage || 'Cannot read this file. Check its format and remove any password.',
    });
  }
};
