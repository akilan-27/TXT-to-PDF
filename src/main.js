import { decorate, stage, paper } from './art';
import {
  play,
  motionEnabled,
  setupMotion,
  showPair,
  toggleSettings,
  resize,
  complete,
} from './motion';
import { bindTheme, bindDialog, dragZone } from './ui';
import { createSampleFile } from './samples';
import { updateMetadata } from './metadata';
import { urls, validateFile } from './safety';
import '@fontsource-variable/inter/index.css';
import './style.css';
import './motion.css';
import {
  createIcons,
  Pause,
  Play,
  CloudUpload,
  ArrowRightLeft,
  SlidersHorizontal,
  ChevronDown,
  Check,
  RefreshCw,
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
const icons = () => {
  createIcons({
    icons: {
      Pause,
      Play,
      CloudUpload,
      ArrowRightLeft,
      SlidersHorizontal,
      ChevronDown,
      Check,
      RefreshCw,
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
  // Lucide keeps its marker on generated SVGs. Avoid remounting animated icons on sibling updates.
  document.querySelectorAll('svg[data-lucide]').forEach((el) => el.removeAttribute('data-lucide'));
};
decorate();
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
$('#toggle').onclick = () => toggleSettings($('#toggle'), $('#conversion-options-panel'));
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      $('#offline').textContent = 'Offline ready';
    })
    .catch(() => {});
}

function choosePair(from, to, navigate = true) {
  if (busy && navigate) {
    dialog.close();
    $('#error').textContent = 'Finish or cancel the current batch before switching formats.';
    return;
  }
  const reversing = from && preset?.[0] === to && preset?.[1] === from;
  const swapFocus = document.activeElement?.id === 'swap';
  preset = from ? [from, to] : null;
  const path = from ? route(from, to) : '/';
  if (navigate && location.pathname !== path) history.pushState(null, '', path);
  const name = from ? title(from, to) : 'Drop your files here';
  updateMetadata(from, to);
  $('#sample').firstChild.textContent =
    'Try a sample ' + (from && from !== 'doc' ? from.toUpperCase() : 'file');
  $('#prompt').textContent = name;
  $('#hint').textContent = from
    ? 'Drop matching files here or browse your device'
    : 'or choose files from your device';
  const canSwap = from && inputs.includes(to) && outputs(to).includes(from);
  stage(from, to, canSwap ? () => choosePair(to, from) : null, (source) =>
    panel('formats', source)
  );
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
  showPair(reversing);
  if (navigate) {
    $('#error').textContent = '';
    if (jobs.length) {
      render();
      if (from) input.click();
      return;
    }
    if (swapFocus && $('#swap')) $('#swap').focus({ preventScroll: true });
    else $('#prompt').focus({ preventScroll: true });
    if (!swapFocus)
      $('#box').scrollIntoView({
        behavior: motionEnabled() ? 'smooth' : 'instant',
        block: 'center',
      });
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
  link.innerHTML =
    '<div class="flip" aria-hidden="true">' +
    paper(a) +
    paper(b) +
    '</div>' +
    title(a, b) +
    '<i data-lucide="arrow-up-right"></i>';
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
setupMotion(icons);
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
        b.dataset.source = f;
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
          play(
            $('#targets'),
            [
              { opacity: 0.3, transform: 'translateY(-6px)' },
              { opacity: 1, transform: 'none' },
            ],
            220
          );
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
function panel(kind, source) {
  if (kind === 'formats') formats();
  else
    article.innerHTML =
      '<h2 id="panelTitle">How it works</h2><h3>1. Add files</h3><p>Drop up to 10 files, 25 MB each. Files stay in this browser tab. Tap a file icon or press Ctrl or ⌘ + K to find a format.</p><h3>2. Choose an output</h3><p>Word and PDF conversions extract text without OCR. Use the arrows between the file icons to swap compatible formats. For page layouts, convert a PDF to images. Conversion options let you select PDF pages, image quality and workbook sheets.</p><h3>3. Convert and download</h3><p>Save each result or download a ZIP. Clear the queue to release your results.</p>';
  showDialog();
  if (source) {
    $('#results [data-source="' + source + '"]').click();
    $('#targets').scrollIntoView({ block: 'nearest' });
  } else $('#search')?.focus();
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
    $('#box').scrollIntoView({ block: 'center', behavior: motionEnabled() ? 'smooth' : 'instant' });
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
// Keep each file's controls mounted while siblings progress, complete, or leave.
queue.innerHTML =
  '<div class="toolbar"><button id="more"><i data-lucide="plus"></i>Add files</button><button id="all-types">All file types</button><button id="clear">Clear all</button></div><div id="rows"></div><button class="primary"></button>';
$('#more').onclick = () => input.click();
$('#all-types').onclick = () => choosePair();
$('#clear').onclick = () => {
  jobs.forEach(release);
  urls.clear();
  jobs = [];
  $('#error').textContent = '';
  render();
  $('#choose').focus({ preventScroll: true });
};
const convertButton = queue.querySelector('.primary');
convertButton.onclick = processFiles;

function createRow(j) {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `<div class="file-art">${paper(j.from)}</div><b></b>
 <i data-lucide="arrow-right"></i>
 <select aria-label="Output format">${outputs(j.from)
   .map((t) => '<option value="' + t + '">' + label(t) + '</option>')
   .join('')}</select>
 <div class="action"></div>
 <button class="remove" aria-label="Remove file"><i data-lucide="x"></i></button>
 <small></small>`;
  row.querySelector('b').textContent = j.file.name;
  const select = row.querySelector('select');
  select.value = j.to;
  select.onchange = () => {
    release(j);
    j.to = select.value;
    render();
    play(select, [{ scale: 0.96 }, { scale: 1 }], 200);
  };
  row.querySelector('.remove').onclick = () => {
    const restoreFocus = row.contains(document.activeElement);
    const index = jobs.indexOf(j);
    release(j);
    jobs.splice(index, 1);
    $('#error').textContent = '';
    render();
    const next = jobs[Math.min(index, jobs.length - 1)];
    if (restoreFocus)
      (next ? next.row.querySelector('.remove') : $('#choose')).focus({ preventScroll: true });
  };
  return row;
}
function showProgress(j) {
  const meter = j.row.querySelector('progress');
  if (!meter) return;
  meter.value = j.progress;
  const text = (j.stage || 'Queued') + ' ' + j.progress + '%';
  j.row.querySelector('.stage').textContent = text;
  meter.setAttribute('aria-valuetext', text);
}
function updateRow(j) {
  const row = j.row;
  const state = j.error ? 'error' : j.url ? 'ready' : busy ? 'running' : 'idle';
  const previous = row.dataset.state;
  const status = row.querySelector('small');
  if (state === 'idle')
    status.textContent = note(j.from, j.to).replace(
      'First worksheet only',
      settings().allSheets ? 'All worksheets' : 'First worksheet only'
    );
  if (previous === state) return;
  row.dataset.state = state;
  const action = row.querySelector('.action');
  action.replaceChildren();
  status.className = '';
  if (state === 'running') {
    status.innerHTML = '<div class="stage"></div><progress max="100"></progress>';
    status.querySelector('progress').setAttribute('aria-label', j.file.name);
    showProgress(j);
    action.innerHTML = '<button class="cancel">Cancel</button>';
    action.firstChild.onclick = () => {
      j.error = 'Cancelled';
      j.controller?.abort();
      render();
    };
  } else if (state === 'error') {
    status.className = 'bad';
    status.textContent = j.error;
  } else if (state === 'ready') {
    status.className = 'ready';
    status.innerHTML =
      '<i data-lucide="check"></i>Ready · ' + Math.max(1, Math.round(j.blob.size / 1024)) + ' KB';
    const link = document.createElement('a');
    link.href = j.url;
    link.download = j.name;
    link.innerHTML = '<i data-lucide="download"></i>Download';
    action.append(link);
    complete(link);
  }
  if (previous === 'ready' || state === 'ready') {
    const tile = row.querySelector('.file-art');
    tile.innerHTML = paper(state === 'ready' ? ext(j.name) : j.from);
    play(
      tile,
      [{ transform: 'perspective(200px) rotateY(96deg) scale(.75)' }, { transform: 'none' }],
      370
    );
  }
}

function render() {
  const switching = queue.hidden !== !jobs.length;
  const sizeChanged =
    $('#rows').childElementCount !== jobs.length ||
    convertButton.hidden !== (jobs.length === 1 && !!jobs[0].url);
  const draw = () => {
    $('#drop').hidden = !!jobs.length;
    queue.hidden = !jobs.length;
    $('#all-types').hidden = !preset;
    const rows = $('#rows');
    const active = new Set(jobs.map((j) => j.row));
    let changed = 0;
    for (const row of [...rows.children])
      if (!active.has(row)) {
        row.remove();
        changed++;
      }
    for (const j of jobs) {
      if (!j.row) {
        j.row = createRow(j);
        rows.append(j.row);
        play(
          j.row,
          [
            { opacity: 0.1, translate: '0 10px' },
            { opacity: 1, translate: '0 0' },
          ],
          320,
          { delay: Math.min(changed++ * 40, 180), fill: 'backwards' }
        );
      }
      updateRow(j);
    }
    const done = jobs.every((j) => j.url);
    convertButton.hidden = done && jobs.length < 2;
    const text = busy
      ? 'Processing…'
      : done
        ? 'Download all (.zip)'
        : jobs.length > 1
          ? 'Convert files'
          : 'Convert file';
    if (convertButton.textContent !== text)
      convertButton.innerHTML =
        '<i data-lucide="' +
        (busy ? 'refresh-cw' : done ? 'download' : 'arrow-right-left') +
        '"></i>' +
        text;
    document
      .querySelectorAll(
        '#queue button:not(.cancel),#queue select,#options input,#options select,#sample'
      )
      .forEach((el) => (el.disabled = busy));
    icons();
  };
  if (switching || sizeChanged) {
    resize($('#box'), draw);
    if (switching && !jobs.length) showPair();
  } else draw();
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
      showProgress(j);
      try {
        let { blob, suffix } = await run(
          { fileId: j.id, file: j.file, from: j.from, to: j.to, options: settings() },
          j.controller.signal,
          (value, stage) => {
            j.stage = stage;

            j.progress = value;
            showProgress(j);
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
