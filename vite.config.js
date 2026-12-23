import { pairs, route, title } from './src/formats.js';
export default {
  worker: { format: 'es' },
  build: { target: 'es2022' },
  plugins: [
    {
      name: 'conversion-pages',
      enforce: 'post',
      generateBundle(_, bundle) {
        const template = bundle['index.html'].source;
        for (const [from, to] of pairs) {
          const name = title(from, to);
          this.emitFile({
            type: 'asset',
            fileName: route(from, to).slice(1) + '/index.html',
            source: template
              .replace(/<title>.*?<\/title>/, '<title>' + name + ' · Filefold</title>')
              .replace('Drop your files here', name)
              .replace(
                /content="Convert PDF[^"]+"/,
                'content="Convert ' +
                  name +
                  ' locally in your browser with Filefold. No upload required."'
              ),
          });
        }
      },
    },
  ],
};
