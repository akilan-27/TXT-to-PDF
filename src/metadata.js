import { title, route } from './formats.js';
export const origin = 'https://txt-to-pdf-nu.vercel.app';
export function metadata(a, b) {
  const name = a ? title(a, b) : 'File';
  const heading = name + ' Converter — Free, Private & Local | Filefold';
  const description =
    (a ? 'Convert ' + name : 'Convert documents, spreadsheets and images') +
    ' directly in your browser. No uploads, up to 25 MB per file.';
  const url = origin + (a ? route(a, b) : '/');
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Filefold',
    url,
    description,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
  return { heading, description, url, schema };
}
export function tags(a, b) {
  const { heading, description, url, schema } = metadata(a, b);
  const escape = (s) => s.replaceAll('&', '&amp;');
  return (
    '<title>' +
    escape(heading) +
    '</title><meta name="description" content="' +
    description +
    '"><link rel="canonical" href="' +
    url +
    '">' +
    ['og', 'twitter']
      .flatMap((kind) =>
        Object.entries({
          title: heading,
          description,
          url,
          ...(kind === 'og' ? { type: 'website' } : { card: 'summary' }),
        }).map(
          ([key, value]) =>
            '<meta ' +
            (kind === 'og' ? 'property' : 'name') +
            '="' +
            kind +
            ':' +
            key +
            '" content="' +
            escape(value) +
            '">'
        )
      )
      .join('') +
    '<script type="application/ld+json">' +
    JSON.stringify(schema) +
    '</script>'
  );
}
export function updateMetadata(a, b) {
  document.head
    .querySelectorAll(
      'title,meta[name=description],link[rel=canonical],meta[property^="og:"],meta[name^="twitter:"],script[type="application/ld+json"]'
    )
    .forEach((el) => el.remove());
  document.head.insertAdjacentHTML('beforeend', tags(a, b));
}
