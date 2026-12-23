import '@fontsource-variable/inter/index.css';
import './style.css';
import {
  createIcons,
  Upload,
  ShieldCheck,
  ArrowRight,
  ArrowUpRight,
  X,
  Moon,
  Sun,
  Download,
  Plus,
} from 'lucide';
import { inputs, outputs, note, ext } from './formats';
const $ = (s) => document.querySelector(s);
const icons = () =>
  createIcons({
    icons: {
      Upload,
      ShieldCheck,
      ArrowRight,
      ArrowUpRight,
      X,
      Moon,
      Sun,
      Download,
      Plus,
    },
  });
const paper = (label, color, size = 32) =>
  `<svg aria-hidden="true" width="${size}" viewBox="0 0 64 78"><path fill="${color}" d="M9 1H42L62 21V69Q62 77 54 77H9Q1 77 1 69V9Q1 1 9 1"/><path fill="#fff" opacity=".55" d="M42 1V14Q42 21 49 21H62"/><path stroke="white" opacity=".72" stroke-linecap="round" stroke-width="4" d="M14 27H32M14 36H46"/><text x="31" y="62" font-weight="800" font-size="17" text-anchor="middle" fill="white">${label}</text></svg>`;
const pdf = paper('PDF', '#f45160'),
  word = paper('DOC', '#4087ef'),
  excel = paper('XLS', '#19b488'),
  txt = paper('TXT', '#8871eb'),
  jpg = paper('JPG', '#f5a02e');
$('.fan').innerHTML = word + pdf + excel;
const input = $('#input'),
  queue = $('#queue'),
  dialog = $('dialog'),
  article = $('article');
let jobs = [],
  preset = null,
  busy = false;
function theme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  $('#theme').innerHTML = `<i data-lucide="${dark ? 'sun' : 'moon'}"></i>`;
  icons();
}
theme(localStorage.theme === 'dark');
$('#theme').onclick = () => {
  localStorage.theme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
  theme(localStorage.theme === 'dark');
};
function choosePair(from, to) {
  if (busy) return;
  preset = from ? [from, to] : null;
  $('#prompt').textContent = from
    ? `${from.toUpperCase()} to ${to.toUpperCase()}`
    : 'Drop your files here';
  $('#hint').textContent = from
    ? 'Drop matching files here or browse your device'
    : 'or choose files from your device';
  $('#limit').innerHTML = from
    ? '<button style="margin:auto">Show all file types</button>'
    : 'Up to 25 MB per file';
  if (from) $('#limit button').onclick = () => choosePair();
  input.accept = (from ? [from] : inputs)
    .flatMap((f) => (f === 'jpg' ? ['.jpg', '.jpeg'] : ['.' + f]))
    .join(',');
  dialog.close();
  if (from) {
    if (jobs.length) input.click();
    else $('#box').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}
choosePair();
for (const [label, icon, from, to] of [
  ['PDF to Word', pdf, 'pdf', 'docx'],
  ['Word to PDF', word, 'docx', 'pdf'],
  ['Excel to PDF', excel, 'xlsx', 'pdf'],
  ['TXT to PDF', txt, 'txt', 'pdf'],
  ['PDF to JPG', pdf, 'pdf', 'jpg'],
  ['JPG to PDF', jpg, 'jpg', 'pdf'],
]) {
  const b = document.createElement('button');
  b.innerHTML = icon + label + '<i data-lucide="arrow-up-right"></i>';
  b.onclick = () => choosePair(from, to);
  $('.grid').append(b);
}
function formats(from) {
  article.innerHTML =
    '<h2>Supported formats</h2><p>Choose an input format to see available conversions.</p>';
  for (const f of inputs) {
    const b = document.createElement('button');
    b.textContent = f.toUpperCase();
    b.onclick = () => formats(f);
    if (f === from) b.style.color = 'var(--accent)';
    article.append(b);
  }
  if (from) {
    article.insertAdjacentHTML('beforeend', '<p>Convert ' + from.toUpperCase() + ' to</p>');
    for (const to of outputs(from)) {
      const b = document.createElement('button');
      b.textContent = to.toUpperCase();
      b.onclick = () => choosePair(from, to);
      article.append(b);
    }
  }
}
document.querySelectorAll('[data-panel]').forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.panel === 'formats') formats('pdf');
      else
        article.innerHTML =
          '<h2>How it works</h2><h3>1. Add files</h3><p>Select or drop up to 10 files, 25 MB each. Files are processed locally in this tab.</p><h3>2. Choose an output</h3><p>Pick a format for each file. Word and PDF conversions extract text. Spreadsheets use first-sheet values. To preserve the appearance of a PDF, choose an image format.</p><h3>3. Convert and download</h3><p>Save each result or download the batch as a ZIP. Clearing the queue releases the results.</p>';
      dialog.showModal();
    })
);
$('#choose').onclick = () => input.click();
input.onchange = () => {
  add([...input.files]);
  input.value = '';
};
window.ondragover = (e) => {
  e.preventDefault();
  $('#box').classList.add('over');
};
window.ondragleave = () => $('#box').classList.remove('over');
window.ondrop = (e) => {
  e.preventDefault();
  $('#box').classList.remove('over');
  add([...e.dataTransfer.files]);
};
function add(files) {
  if (busy) return;
  let errors = [];
  for (const file of files) {
    const from = ext(file.name);
    if (!inputs.includes(from) || !file.name.includes('.')) errors.push('Unsupported file type.');
    else if (!file.size || file.size > 25 * 1024 ** 2)
      errors.push('Choose non-empty files up to 25 MB.');
    else if (jobs.length >= 10) errors.push('Maximum 10 files per batch.');
    else if (preset && from !== preset[0])
      errors.push('Expected ' + preset[0].toUpperCase() + '. Select all file types to switch.');
    else
      jobs.push({
        file,
        from,
        to: preset?.[1] || (from === 'pdf' ? 'docx' : 'pdf'),
      });
  }
  $('#error').textContent = [...new Set(errors)].join(' ');
  if (jobs.length) choosePair();
  render();
}
function release(j) {
  if (j.url) URL.revokeObjectURL(j.url);
  delete j.url;
  delete j.blob;
  delete j.error;
}
function render() {
  $('#drop').hidden = !!jobs.length;
  queue.hidden = !jobs.length;
  queue.innerHTML =
    '<div class="toolbar"><button id="more"><i data-lucide="plus"></i>Add files</button><button id="clear">Clear all</button></div>';
  $('#more').onclick = () => {
    choosePair();
    input.click();
  };
  $('#clear').onclick = () => {
    jobs.forEach(release);
    jobs = [];
    $('#error').textContent = '';
    choosePair();
    render();
  };
  for (const j of jobs) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<b></b><i data-lucide="arrow-right"></i><select aria-label="Output format">${outputs(
      j.from
    )
      .map((t) => '<option value="' + t + '">' + t.toUpperCase() + '</option>')
      .join(
        ''
      )}</select><button aria-label="Remove file"><i data-lucide="x"></i></button><small></small>`;
    row.querySelector('b').textContent = j.file.name;
    const select = row.querySelector('select');
    select.value = j.to;
    select.onchange = () => {
      release(j);
      j.to = select.value;
      render();
    };
    row.querySelector('button').onclick = () => {
      release(j);
      jobs = jobs.filter((x) => x !== j);
      $('#error').textContent = '';
      render();
    };
    const status = row.querySelector('small');
    status.textContent = j.error || note(j.from, j.to);
    if (j.error) status.className = 'bad';
    if (j.url) {
      const a = document.createElement('a');
      a.href = j.url;
      a.download = j.name;
      a.innerHTML = '<i data-lucide="download"></i>Download';
      status.before(a);
    }
    queue.append(row);
  }
  const done = jobs.every((j) => j.url);
  if (!done || jobs.length > 1) {
    const b = document.createElement('button');
    b.className = 'primary';
    b.textContent = busy
      ? 'Processing…'
      : done
        ? 'Download all (.zip)'
        : jobs.length > 1
          ? 'Convert files'
          : 'Convert file';
    b.onclick = processFiles;
    queue.append(b);
  }
  queue.querySelectorAll('button,select').forEach((el) => (el.disabled = busy));
  icons();
}
async function processFiles() {
  busy = true;
  $('#error').textContent = '';
  render();
  try {
    const { convert, archive } = await import('./convert');
    if (jobs.every((j) => j.url)) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await archive(jobs));
      a.download = 'Filefold.zip';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } else
      for (const j of jobs.filter((j) => !j.url)) {
        try {
          release(j);
          const { blob, suffix } = await convert(j.file, j.from, j.to);
          j.name = j.file.name.replace(/\.[^.]+$/, '') + '.' + suffix;
          j.blob = blob;
          j.url = URL.createObjectURL(blob);
        } catch (e) {
          j.error =
            e.userMessage || 'Cannot read this file. Check the format and remove any password.';
          console.warn(e);
        }
        render();
      }
  } catch (e) {
    console.error(e);
    $('#error').textContent = 'Conversion failed. Refresh and try again.';
  } finally {
    busy = false;
    render();
  }
}
icons();
