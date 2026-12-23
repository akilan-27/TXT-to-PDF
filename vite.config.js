import { pairs, route, title } from './src/formats.js';
import { origin, tags } from './src/metadata.js';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const chunks = (id) =>
  id.includes('/node_modules/@e965/xlsx/xlsx.mjs')
    ? 'workbooks'
    : id.endsWith('/pdfjs-dist/build/pdf.mjs')
      ? 'pdf-reader'
      : id.endsWith('/jspdf/dist/jspdf.es.min.js')
        ? 'pdf-writer'
        : undefined;
const security = JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers;
export default {
  preview: { headers: Object.fromEntries(security.map(({ key, value }) => [key, value])) },
  worker: {
    format: 'es',
    rollupOptions: { output: { manualChunks: chunks, onlyExplicitManualChunks: true } },
  },
  build: {
    target: 'es2022',
    rollupOptions: { output: { manualChunks: chunks, onlyExplicitManualChunks: true } },
  },
  plugins: [
    {
      name: 'conversion-pages',
      enforce: 'post',
      apply: 'build',
      generateBundle(_, bundle) {
        const template = bundle['index.html'].source.replace(
          /<meta\s+name="description"[^>]*>/,
          ''
        );
        const page = (a, b) =>
          template
            .replace(/<title>.*?<\/title>/, tags(a, b))
            .replace('Drop your files here', a ? title(a, b) : 'Drop your files here');
        bundle['index.html'].source = page();
        for (const [a, b] of pairs)
          this.emitFile({
            type: 'asset',
            fileName: route(a, b).slice(1) + '/index.html',
            source: page(a, b),
          });
      },
      writeBundle({ dir }) {
        const paths = ['/', ...pairs.map((p) => route(...p))];
        writeFileSync(
          dir + '/sitemap.xml',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            paths.map((p) => '<url><loc>' + origin + p + '</loc></url>').join('') +
            '</urlset>'
        );
        writeFileSync(
          dir + '/robots.txt',
          'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n'
        );
        const assets = [
          '/',
          '/fold.svg',
          '/manifest.webmanifest',
          ...readdirSync(dir + '/assets').map((f) => '/assets/' + f),
        ];
        const shell = readFileSync(dir + '/index.html', 'utf8');
        const hash = createHash('sha256')
          .update(shell.match(/<script>([\s\S]*?)<\/script>/)[1])
          .digest('base64');
        if (!security[0].value.includes(hash))
          this.error('Theme bootstrap hash needs updating in vercel.json');
        const sw = readFileSync('offline.js', 'utf8');
        const version =
          'filefold-' +
          createHash('sha256')
            .update(shell + assets.join() + sw)
            .digest('hex')
            .slice(0, 16);
        writeFileSync(
          dir + '/sw.js',
          'const version=' +
            JSON.stringify(version) +
            ',assets=' +
            JSON.stringify(assets) +
            ';\n' +
            sw
        );
      },
    },
  ],
};
