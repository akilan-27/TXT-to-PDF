import { images, sheets } from './formats.js';

// One symbol per format family. Unique gradient IDs keep simultaneous instances independent.
let serial = 0;
const palettes = {
  pdf: ['#ff826d', '#ff484e', '#df223d'],
  word: ['#64bcff', '#3784ff', '#2453da'],
  grid: ['#55e2bc', '#13bc91', '#00966d'],
  photo: ['#ffca66', '#ff9d38', '#ec681c'],
  text: ['#bc9dff', '#8f67f8', '#6841df'],
};
const marks = {
  pdf: '<path d="M21 51c-6-4 22-14 28-9 5 5-8 5-15-5-5-8-6-19-2-18 6 2-5 35-11 32Z" stroke-width="2.6"/>',
  word: '<path d="m17 26 6 21 7-21 7 21 6-21" stroke-width="4.2"/>',
  grid: '<rect x="17" y="25" width="28" height="21" rx="2.5"/><path d="M17 32h28M17 39h28M26 32v14M36 32v14"/>',
  photo:
    '<rect x="17" y="25" width="30" height="22" rx="3"/><circle cx="26" cy="32" r="2"/><path d="m18 44 8-6 5 4 8-9 8 8"/>',
  text: '<path d="M17 26h22M17 33h30M17 40h30M17 47h17" stroke-width="3"/>',
};
export function paper(f) {
  const kind =
    f === 'pdf'
      ? 'pdf'
      : images.includes(f)
        ? 'photo'
        : sheets.includes(f)
          ? 'grid'
          : f.startsWith('doc')
            ? 'word'
            : 'text';
  const [light, base, deep] = palettes[kind];
  const id = 'sheet' + serial++;
  const face = 'M10 1H41Q43 1 45 3L61 19Q63 21 63 24V68Q63 76 55 76H9Q1 76 1 68V10Q1 1 10 1Z';
  return `<svg class="paper" aria-hidden="true" width="34" viewBox="0 0 64 80">
 <defs>
 <linearGradient id="${id}" x1="0" y1="0" x2=".72" y2="1"><stop stop-color="${light}"/><stop offset=".55" stop-color="${base}"/><stop offset="1" stop-color="${deep}"/></linearGradient>
 <linearGradient id="${id}f" x2=".6" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="${light}"/></linearGradient>
 </defs>
 <path d="${face}" fill="${deep}" transform="translate(0 2.5)"/>
 <path d="${face}" fill="url(#${id})" stroke="white" stroke-opacity=".4" stroke-width=".9"/>
 <path d="M42 2V17Q42 25 50 25H63V22Z" fill="${deep}" opacity=".43"/>
 <path d="M42 1Q44 1 46 4L61 19Q63 21 63 22H50Q42 22 42 14Z" fill="url(#${id}f)"/>
 <g fill="none" stroke="white" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.3">${marks[kind]}</g>
 <text x="32" y="66" font-weight="800" font-size="${f.length > 3 ? 13 : 15}" fill="white" text-anchor="middle">${f.toUpperCase()}</text>
 </svg>`;
}

const star =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 0C14 9 15 10 24 12 15 14 14 15 12 24 10 15 9 14 0 12 9 10 10 9 12 0"/></svg>';
export function decorate() {
  const sky = document.querySelector('.sky');
  // Sweep a family of curves past the sides of the card. Move only the finished layers.
  sky.innerHTML = [0, 1]
    .map(
      (
        side
      ) => `<svg class="wave" viewBox="0 0 600 560" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="silk${side}"><stop stop-color="currentColor" stop-opacity=".52"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
 <g fill="none" stroke="url(#silk${side})" stroke-width="1.1">
 ${Array.from({ length: 22 }, (_, i) => `<path d="M-20 ${135 + i * 9} C 132 ${420 + i * 5} 268 ${70 + i * 8} 620 ${260 - i * 5}"/>`).join('')}
 </g></svg>`
    )
    .join('');
  document.querySelector('.stardust').innerHTML = star.repeat(4);
}

export function stage(from, to, reverse, choose) {
  const fan = document.querySelector('.fan');
  fan.classList.toggle('pair', Boolean(from));
  function tile(f, side) {
    const action = from
      ? side === 'left'
        ? 'Change input'
        : 'Change output'
      : 'Convert ' + f.toUpperCase();
    return `<button type="button" class="leaf ${side}" data-format="${f}" aria-label="${action}" aria-haspopup="dialog"><span class="float">${paper(f)}</span></button>`;
  }
  const center = reverse
    ? '<button type="button" id="swap" title="Swap formats" aria-label="Swap formats"><i data-lucide="arrow-right-left"></i></button>'
    : '<i data-lucide="arrow-right"></i>';
  fan.innerHTML = from
    ? tile(from, 'left') + center + tile(to, 'right')
    : tile('docx', 'left') + tile('pdf', 'center') + tile('xlsx', 'right');
  fan.querySelectorAll('.leaf').forEach((el) => {
    el.onclick = () =>
      choose(from ? (el.classList.contains('left') ? null : from) : el.dataset.format);
  });
  if (reverse) fan.querySelector('#swap').onclick = reverse;
}
