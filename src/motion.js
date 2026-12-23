const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const settle = 'cubic-bezier(.21,.88,.27,1.16)';
const ease = 'cubic-bezier(.2,.8,.23,1)';

export function play(node, frames, duration = 320, options = {}) {
  if (!node || !motionEnabled() || !node.animate) return;
  return node.animate(frames, { duration, easing: ease, ...options });
}

// Use the actual distance between the centers to make both sheets land in the opposite slot.
export function showPair(reversing = false) {
  const fan = document.querySelector('.fan');
  const pair = fan.classList.contains('pair');
  const left = fan.querySelector('.left'),
    right = fan.querySelector('.right');
  const gap = right.offsetLeft - left.offsetLeft;
  for (const [node, dir] of [
    [left, 1],
    [right, -1],
  ]) {
    if (reversing) {
      play(
        node,
        [
          { transform: `translateX(${dir * gap}px) rotate(${16 * dir}deg)` },
          {
            transform: `translate(${(dir * gap) / 2}px,${dir * 43}px) rotate(${12 * dir}deg) scale(.64)`,
            offset: 0.5,
          },
          { transform: 'none' },
        ],
        460,
        { easing: 'cubic-bezier(.5,0,.23,1)' }
      );
    } else {
      play(
        node,
        [
          {
            transform: `translate(${dir * gap * 0.45}px,12px) scale(.76) rotate(${dir * 15}deg)`,
            opacity: 0,
          },
          { transform: 'none', opacity: 1 },
        ],
        510,
        { easing: settle }
      );
    }
  }
  play(
    fan.querySelector('.center'),
    [
      { opacity: 0, transform: 'translateY(-22px) scale(.75)' },
      { opacity: 1, transform: 'none' },
    ],
    480,
    { easing: settle }
  );
  if (reversing)
    play(fan.querySelector('#swap'), [{ scale: 1 }, { scale: 0.55 }, { scale: 1 }], 460, {
      easing: 'cubic-bezier(.5,0,.23,1)',
    });
  if (pair)
    play(
      fan.querySelector('#swap svg'),
      [{ transform: 'rotate(-180deg)' }, { transform: 'none' }],
      400
    );
  play(
    document.querySelector('#prompt'),
    [
      { opacity: 0.3, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'none' },
    ],
    260
  );
}

// Track the artwork inside its stable hit area. One paint per frame, no idle drawing loop.
export function track(surface) {
  let frame, x, y;
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    surface.classList.remove('tracking');
    surface.style.removeProperty('--px');
    surface.style.removeProperty('--py');
  }
  surface.addEventListener('pointermove', (event) => {
    if (!motionEnabled() || !fine.matches || event.pointerType !== 'mouse') return;
    x = event.clientX;
    y = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const rect = surface.getBoundingClientRect();
      if (!rect.width || !motionEnabled()) return;
      surface.classList.add('tracking');
      surface.style.setProperty('--px', String((x - rect.left) / rect.width - 0.5));
      surface.style.setProperty('--py', String((y - rect.top) / rect.height - 0.5));
    });
  });
  surface.addEventListener('pointerleave', reset);
  surface.addEventListener('pointercancel', reset);
  reduced.addEventListener('change', reset);
}

export function motionEnabled() {
  return !reduced.matches && !document.documentElement.classList.contains('still');
}
export function setupMotion(refresh) {
  const button = document.querySelector('#motion');
  function update(still) {
    const text = still ? 'Resume animations' : 'Pause animations';
    document.documentElement.classList.toggle('still', still);
    button.setAttribute('aria-label', text);
    button.title = text;
    button.innerHTML = '<i data-lucide="' + (still ? 'play' : 'pause') + '"></i>';
    if (!motionEnabled()) {
      document.querySelectorAll('.tracking').forEach((el) => el.classList.remove('tracking'));
      for (const effect of document.getAnimations()) {
        if (Number.isFinite(effect.effect?.getComputedTiming().endTime)) effect.finish();
      }
    }
    refresh();
  }
  let still = false;
  try {
    still = localStorage.getItem('filefold-motion') === 'off';
  } catch {}
  update(still);
  reduced.addEventListener('change', () => update(still));
  button.onclick = () => {
    still = !still;
    update(still);
    try {
      localStorage.setItem('filefold-motion', still ? 'off' : 'on');
    } catch {}
  };

  for (const surface of document.querySelectorAll('#drop,.grid a')) track(surface);
  const grid = document.querySelector('.grid');
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      Array.from(grid.children).forEach((link, i) =>
        play(
          link,
          [
            { translate: '0 12px', opacity: 0.15 },
            { translate: '0 0', opacity: 1 },
          ],
          375,
          { delay: i * 42, fill: 'backwards' }
        )
      );
      observer.disconnect();
    }
  });
  observer.observe(grid);
  const nav = document.querySelector('.links');
  const line = document.createElement('div');
  line.className = 'nav-line';
  nav.append(line);
  function slide(el) {
    line.style.width = el.offsetWidth + 'px';
    line.style.transform = 'translateX(' + el.offsetLeft + 'px)';
  }
  const home = () => slide(nav.firstElementChild);
  for (const el of nav.querySelectorAll('a,button')) {
    el.onpointerenter = () => slide(el);
    el.onfocus = () => slide(el);
  }
  nav.addEventListener('pointerleave', home);
  nav.addEventListener('focusout', home);
  new ResizeObserver(home).observe(nav);
  home();
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.primary, .grid a');
    if (!el || el.disabled || !motionEnabled()) return;
    const rect = el.getBoundingClientRect();
    const spot = document.createElement('i');
    spot.className = 'ripple';
    spot.style.left = e.clientX - rect.left + 'px';
    spot.style.top = e.clientY - rect.top + 'px';
    el.append(spot);
    const animation = play(
      spot,
      [
        { scale: 0, opacity: 0.34 },
        { scale: 1, opacity: 0 },
      ],
      510
    );
    if (animation) animation.onfinish = () => spot.remove();
    else spot.remove();
  });
}

// Transition height only when the active panel changes, never on per-file progress events.
const sizing = new WeakMap();
export function resize(panel, mutate) {
  const height = panel.getBoundingClientRect().height;
  sizing.get(panel)?.cancel();
  mutate();
  const target = panel.getBoundingClientRect().height;
  if (height === target || !height || !target || !motionEnabled()) return;
  const animation = play(
    panel,
    [
      { height: height + 'px', overflow: 'clip' },
      { height: target + 'px', overflow: 'clip' },
    ],
    310
  );
  if (animation) sizing.set(panel, animation);
}

export function toggleSettings(button, panel) {
  const open = button.getAttribute('aria-expanded') !== 'true';
  button.setAttribute('aria-expanded', String(open));
  const start = panel.getBoundingClientRect().height;
  sizing.get(panel)?.cancel();
  panel.hidden = false;
  panel.inert = !open;
  const end = open ? panel.scrollHeight : 0;
  const animation = play(
    panel,
    [
      { height: start + 'px', opacity: open ? 0.2 : 1 },
      { height: end + 'px', opacity: open ? 1 : 0 },
    ],
    250
  );
  if (!animation) {
    panel.hidden = !open;
    return;
  }
  sizing.set(panel, animation);
  animation.onfinish = () => {
    if (sizing.get(panel) === animation) panel.hidden = !open;
  };
}

export function complete(node) {
  if (!motionEnabled()) return;
  play(
    node,
    [
      { scale: '.86', opacity: 0 },
      { scale: 1, opacity: 1 },
    ],
    380,
    { easing: settle }
  );
  for (let i = 0; i < 9; i++) {
    const dot = document.createElement('i');
    dot.className = 'fleck';
    const angle = (2 * Math.PI * i) / 9;
    const x = Math.round(65 * Math.cos(angle)),
      y = Math.round(32 * Math.sin(angle));
    node.append(dot);
    const animation = play(
      dot,
      [
        { transform: 'scale(.2)', opacity: 0 },
        { opacity: 1, offset: 0.25 },
        { transform: `translate(${x}px,${y}px) rotate(${i * 80}deg)`, opacity: 0 },
      ],
      600
    );
    if (animation) animation.onfinish = () => dot.remove();
  }
}
