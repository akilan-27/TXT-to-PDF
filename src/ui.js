export function bindTheme(refresh) {
  const root = document.documentElement,
    button = document.querySelector('#theme');
  const system = matchMedia('(prefers-color-scheme: dark)');
  let explicit = root.dataset.saved === 'yes',
    timer;
  function apply(value) {
    const dark = value === 'dark';
    root.dataset.theme = value;
    root.style.colorScheme = value;
    button.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    button.setAttribute('aria-pressed', String(dark));
    button.innerHTML = '<i data-lucide="' + (dark ? 'sun' : 'moon') + '"></i>';
    refresh();
  }
  apply(root.dataset.theme);
  system.addEventListener('change', () => {
    if (!explicit) apply(system.matches ? 'dark' : 'light');
  });
  button.onclick = () => {
    explicit = true;
    root.classList.add('switching');
    clearTimeout(timer);
    timer = setTimeout(() => root.classList.remove('switching'), 190);
    const value = root.dataset.theme === 'dark' ? 'light' : 'dark';
    apply(value);
    try {
      localStorage.setItem('filefold-theme', value);
    } catch {}
  };
}
export function bindDialog(dialog) {
  let trigger;
  dialog.addEventListener('close', () => {
    if (!dialog.open && document.activeElement === document.body) trigger?.focus();
  });
  dialog.onclick = (e) => {
    const rect = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom)
    )
      dialog.close();
  };
  dialog.onkeydown = (e) => {
    if (e.key !== 'Tab') return;
    const nodes = dialog.querySelectorAll('input,button:not(:disabled),a[href]');
    const first = nodes[0],
      last = nodes[nodes.length - 1];
    if (document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };
  return () => {
    if (!dialog.open) {
      trigger = document.activeElement;
      dialog.showModal();
    }
  };
}
export function dragZone(enabled, add) {
  let depth = 0;
  const overlay = document.querySelector('#overlay');
  function show(active) {
    overlay.hidden = !active;
    document.body.classList.toggle('dragging', active);
  }
  const clear = () => {
    depth = 0;
    show(false);
  };
  window.ondragenter = (e) => {
    if (e.dataTransfer.types.includes('Files') && enabled()) {
      e.preventDefault();
      depth++;
      show(true);
    }
  };
  window.ondragover = (e) => {
    e.preventDefault();
    if (enabled() && e.dataTransfer.types.includes('Files')) show(true);
  };
  window.ondragleave = () => {
    if (--depth <= 0) clear();
  };
  window.ondragend = clear;
  window.ondrop = (e) => {
    e.preventDefault();
    clear();
    if (enabled()) add([...e.dataTransfer.files]);
  };
}
