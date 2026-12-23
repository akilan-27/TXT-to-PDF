import { bindTheme, bindDialog, dragZone } from './ui';
import { createSampleFile } from './samples';
import { updateMetadata } from './metadata';
import { urls, validateFile } from './safety';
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
import { run, schedule } from './runner';
import { inputs, outputs, note, ext, label, pairs, route, title, images, sheets } from './formats';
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
bindTheme(icons);
const showDialog = bindDialog(dialog);
const announce = (text) => ($('#live').textContent = text);
$('#toggle').onclick = () => {
  const panel = $('#conversion-options-panel');
  panel.hidden = !panel.hidden;
  $('#toggle').setAttribute('aria-expanded', String(!panel.hidden));
};
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      $('#offline').textContent = 'Offline ready';
    })
    .catch(() => {});
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const generic = $('.fan').innerHTML;
const badge = (f) =>
  paper(
    f.toUpperCase(),
    f === 'pdf'
      ? '#f45160'
      : sheets.includes(f)
        ? '#19b488'
        : images.includes(f)
          ? '#da841e'
          : f.startsWith('doc')
            ? '#4087ef'
            : '#8871eb'
  );
function choosePair(from, to, navigate = true) {
  if (busy && navigate) {
    dialog.close();
    $('#error').textContent = 'Finish or cancel the current batch before switching formats.';
    return;
  }
  preset = from ? [from, to] : null;
  const path = from ? route(from, to) : '/';
  if (navigate && location.pathname !== path) history.pushState(null, '', path);
  const name = from ? title(from, to) : 'Drop your files here';
  updateMetadata(from, to);
  $('#sample').firstChild.textContent =
    'Try a sample ' + (from && from !== 'doc' ? from.toUpperCase() : 'file');
  if (!reduced.matches)
    $('.fan').animate(
      [
        { opacity: 0.3, transform: 'translateX(-6px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 160 }
    );
  $('#prompt').textContent = name;
  $('#hint').textContent = from
    ? 'Drop matching files here or browse your device'
    : 'or choose files from your device';
  $('.fan').classList.toggle('pair', !!from);
  $('.fan').innerHTML = from
    ? badge(from) + '<i data-lucide="arrow-right"></i>' + badge(to)
    : generic;
  $('#limit').innerHTML =
    'Up to 25 MB per file' + (from ? ' <button>Show all file types</button>' : '');
  if (from) $('#limit button').onclick = () => choosePair();
  input.accept = (from ? [from] : inputs)
    .flatMap((f) => (f === 'jpg' ? ['.jpg', '.jpeg'] : ['.' + f]))
    .join(',');
  dialog.close();
  if (!navigate && jobs.length) render();
  document
    .querySelectorAll('.grid a')
    .forEach((a) => a.classList.toggle('chosen', a.pathname === path));
  icons();
  if (navigate) {
    $('#error').textContent = '';
    if (jobs.length) {
      render();
      if (from) input.click();
      return;
    }
    $('#prompt').focus({ preventScroll: true });
    $('#box').scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'center' });
    if (!reduced.matches)
      $('#prompt').animate(
        [{ color: 'var(--accent)', transform: 'scale(.97)' }, { transform: 'scale(1)' }],
        { duration: 220 }
      );
  }
}
for (const [a, b] of [
  ['pdf', 'docx'],
  ['docx', 'pdf'],
  ['xlsx', 'pdf'],
  ['txt', 'pdf'],
  ['pdf', 'jpg'],
  ['jpg', 'pdf'],
]) {
  const link = document.createElement('a');
  link.href = route(a, b);
  link.innerHTML = badge(a) + title(a, b) + '<i data-lucide="arrow-up-right"></i>';
  link.onclick = (e) => {
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      choosePair(a, b);
    }
  };
  $('.grid').append(link);
}
function restore() {
  const pair = pairs.find(([a, b]) => route(a, b) === location.pathname.replace(/\/$/, ''));
  choosePair(pair?.[0], pair?.[1], false);
}
window.onpopstate = restore;
restore();
$('.active').onclick = (e) => {
  e.preventDefault();
  choosePair();
};
function formats() {
  article.innerHTML =
    '<h2 id="panelTitle">Formats</h2><input type="search" id="search" placeholder="Search PDF, Word, Excel…" aria-label="Search formats" autofocus><div id="results"></div><div id="targets"></div>';
  const search = $('#search');
  function list() {
    const q = search.value.toLowerCase().trim();
    $('#results').replaceChildren();
    $('#targets').replaceChildren();
    for (const [group, formats] of [
      ['Documents', inputs.filter((f) => !images.includes(f) && !sheets.includes(f))],
      ['Spreadsheets', sheets],
      ['Images', images],
    ]) {
      const matches = formats.filter((f) => label(f).toLowerCase().includes(q));
      if (!matches.length) continue;
      $('#results').insertAdjacentHTML('beforeend', '<h3>' + group + '</h3>');
      for (const f of matches) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-pressed', 'false');
        b.textContent = label(f);
        b.onclick = () => {
          $('#results')
            .querySelectorAll('button')
            .forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          $('#targets').innerHTML = '<h3>Convert ' + label(f) + ' to</h3>';
          for (const to of outputs(f)) {
            const a = document.createElement('button');
            a.type = 'button';
            a.textContent = label(to);
            a.onclick = () => choosePair(f, to);
            $('#targets').append(a);
          }
          $('#targets button').focus();
        };
        $('#results').append(b);
      }
    }
    if (!$('#results').children.length) $('#results').textContent = 'No matching input format.';
  }
  search.oninput = list;
  search.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('#results button')?.click();
    }
  };
  list();
}
function panel(kind) {
  if (kind === 'formats') formats();
  else
    article.innerHTML =
      '<h2 id="panelTitle">How it works</h2><h3>1. Add files</h3><p>Drop up to 10 files, 25 MB each. Files stay in this browser tab. Press Ctrl or ⌘ + K to find a format.</p><h3>2. Choose an output</h3><p>Word and PDF conversions extract text without OCR. For page layouts, convert a PDF to images. Conversion options let you select PDF pages, image quality and workbook sheets.</p><h3>3. Convert and download</h3><p>Save each result or download a ZIP. Clear the queue to release your results.</p>';
  showDialog();
  $('#search')?.focus();
}
document
  .querySelectorAll('[data-panel]')
  .forEach((b) => (b.onclick = () => panel(b.dataset.panel)));
window.onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    panel('formats');
  }
};
$('#sample').onclick = async () => {
  const source = preset?.[0] || 'txt';
  $('#sample').disabled = true;
  try {
    const file = await createSampleFile(source);
    if (busy || source !== (preset?.[0] || 'txt')) return;
    if (source === 'doc') {
      history.pushState(null, '', '/txt-to-pdf');
      restore();
    }
    add([file]);
    if (source === 'doc' && !$('#error').textContent)
      $('#error').textContent = 'Loaded sample TXT → PDF';
    $('#box').scrollIntoView({ block: 'center' });
    $('#queue .primary')?.focus({ preventScroll: true });
  } catch {
    $('#error').textContent = 'Sample unavailable. Please choose a file.';
  } finally {
    $('#sample').disabled = busy;
  }
};
const elevate = () => $('header').classList.toggle('raised', scrollY > 16);
window.addEventListener('scroll', elevate, { passive: true });
elevate();
const reveal = new IntersectionObserver((entries) => {
  if (entries[0].isIntersecting) {
    $('.grid').classList.add('visible');
    reveal.disconnect();
  }
});
reveal.observe($('.grid'));
const settings = () => ({
  pages: $('#pages').value,
  quality: $('#quality').value / 100,
  allSheets: $('#sheets').value === 'all',
});
$('#quality').oninput = () => ($('output').textContent = $('#quality').value + '%');
$('#options').oninput = () => {
  if (jobs.some((j) => j.url || j.error)) {
    jobs.forEach(release);
    render();
  } else
    document
      .querySelectorAll('.row small')
      .forEach(
        (s, i) =>
          (s.textContent = note(jobs[i].from, jobs[i].to).replace(
            'First worksheet only',
            settings().allSheets ? 'All worksheets' : 'First worksheet only'
          ))
      );
};
$('#choose').onclick = () => input.click();
input.onchange = () => {
  add([...input.files]);
  input.value = '';
};

dragZone(() => !busy && !dialog.open, add);
let sequence = 0;
function add(files) {
  if (busy) return;
  let errors = [];
  const before = jobs.length;
  for (const file of files) {
    const from = ext(file.name);
    const error = validateFile(file, jobs.length);
    if (error) errors.push(error);
    else if (preset && from !== preset[0])
      errors.push('Expected ' + preset[0].toUpperCase() + '. Select all file types to switch.');
    else
      jobs.push({
        id: ++sequence,
        file,
        from,
        to: preset?.[1] || (from === 'pdf' ? 'docx' : 'pdf'),
      });
  }
  if (jobs.length > before)
    announce(
      jobs
        .slice(before)
        .map((j) => 'Added ' + j.file.name + ', ready to convert to ' + label(j.to))
        .join('. ')
    );
  $('#error').textContent = [...new Set(errors)].join(' ');

  render();
}
function release(j) {
  if (j.url) urls.remove(j.url);
  delete j.url;
  delete j.blob;
  delete j.error;
}
function render() {
  $('#drop').hidden = !!jobs.length;
  queue.hidden = !jobs.length;
  queue.innerHTML =
    '<div class="toolbar"><button id="more"><i data-lucide="plus"></i>Add files</button><button id="clear">Clear all</button></div>';
  if (preset) {
    const reset = document.createElement('button');
    reset.textContent = 'All file types';
    reset.onclick = () => choosePair();
    $('#more').after(reset);
  }
  $('#more').onclick = () => {
    input.click();
  };
  $('#clear').onclick = () => {
    jobs.forEach(release);
    urls.clear();
    jobs = [];
    $('#error').textContent = '';
    render();
  };
  for (const j of jobs) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<b></b><i data-lucide="arrow-right"></i><select aria-label="Output format">${outputs(
      j.from
    )
      .map((t) => '<option value="' + t + '">' + label(t) + '</option>')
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
    status.textContent =
      j.error ||
      (j.url
        ? 'Ready · ' + Math.max(1, Math.round(j.blob.size / 1024)) + ' KB'
        : note(j.from, j.to).replace(
            'First worksheet only',
            settings().allSheets ? 'All worksheets' : 'First worksheet only'
          ));
    if (busy && !j.url && !j.error) {
      const progress = document.createElement('progress');
      progress.max = 100;
      progress.value = j.progress || 0;
      progress.setAttribute('aria-label', j.file.name);
      j.bar = progress;
      const cancel = document.createElement('button');
      cancel.className = 'cancel';
      cancel.textContent = 'Cancel';
      cancel.onclick = () => {
        j.error = 'Cancelled';
        j.controller?.abort();
        render();
      };
      status.replaceChildren((j.stage || 'Queued') + ' ', progress, cancel);
    }
    if (j.error) status.className = 'bad';
    if (j.url) {
      status.className = 'ready';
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
  document
    .querySelectorAll(
      '#queue button:not(.cancel),#queue select,#options input,#options select,#sample'
    )
    .forEach((el) => (el.disabled = busy));
  icons();
}

async function processFiles() {
  busy = true;
  $('#error').textContent = '';
  const pending = jobs.filter((j) => !j.url);
  pending.forEach((j) => {
    release(j);
    j.progress = 0;
  });
  render();
  try {
    if (!pending.length) {
      const { blob } = await run(
        { archive: jobs.map(({ name, blob }) => ({ name, blob })) },
        new AbortController().signal
      );
      const a = document.createElement('a');
      a.href = urls.create(blob);
      a.download = 'Filefold.zip';
      a.click();
      setTimeout(() => urls.remove(a.href), 60000);
    }
    await schedule(pending, async (j) => {
      if (j.error) return;
      j.stage = 'Reading';
      announce('Conversion started for ' + j.file.name);
      j.controller = new AbortController();
      render();
      try {
        let { blob, suffix } = await run(
          { fileId: j.id, file: j.file, from: j.from, to: j.to, options: settings() },
          j.controller.signal,
          (value, stage) => {
            j.stage = stage;
            if (j.bar.parentNode)
              j.bar.parentNode.firstChild.textContent = stage + ' ' + value + '% ';
            j.progress = value;
            j.bar.value = value;
          }
        );
        if (suffix === 'html') {
          const { default: purify } = await import('dompurify');
          const safe = purify.sanitize(await blob.text(), {
            ALLOWED_TAGS: ['pre'],
            ALLOWED_ATTR: [],
          });
          blob = new Blob(['<!doctype html><meta charset="utf-8"><title>Filefold</title>', safe], {
            type: 'text/html',
          });
        }
        j.controller.signal.throwIfAborted();
        j.name = j.file.name.replace(/\.[^.]+$/, '') + '.' + suffix;
        j.blob = blob;
        j.url = urls.create(blob);
        announce(
          'Conversion complete, ' +
            Math.max(1, Math.round(blob.size / 1024)) +
            ' KB ' +
            suffix.toUpperCase() +
            ' ready to download'
        );
      } catch (e) {
        j.error = e.name === 'AbortError' ? 'Cancelled' : e.message;
        announce(j.error);
      } finally {
        delete j.controller;
        delete j.bar;
        delete j.stage;
        render();
      }
    });
  } catch (e) {
    $('#error').textContent = e.message;
  } finally {
    busy = false;
    render();
  }
}
icons();
