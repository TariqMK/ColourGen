// ColourGen user interface: renders the palette, handles locking, editing,
// copying, undo, the shareable URL and text/PNG export.

import {
  MIN_COLOURS, MAX_COLOURS, SCHEMES, TEXT_FORMATS,
  generatePalette, normaliseHex, hexToRgb, rgbToHsl, prefersDarkText, formatPalette,
} from './palette.js';

const $ = (id) => document.getElementById(id);
const els = {
  palette: $('palette'), scheme: $('scheme'), count: $('count'),
  countUp: $('count-up'), countDown: $('count-down'), undo: $('undo'),
  generate: $('generate'), exportText: $('export-text'), exportPng: $('export-png'),
  schemeNote: $('scheme-note'), dialog: $('export-dialog'), tabs: $('format-tabs'),
  output: $('export-output'), copyText: $('copy-text'), downloadText: $('download-text'),
  toast: $('toast'), template: $('swatch-template'),
};

const LOCK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const UNLOCK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.8"/></svg>';

const state = { colours: [], locked: [], scheme: 'auto', usedScheme: null, format: 'hex' };
const undoStack = [];

// ---------- State changes ----------

function snapshot() {
  undoStack.push({ colours: [...state.colours], locked: [...state.locked], usedScheme: state.usedScheme });
  if (undoStack.length > 100) undoStack.shift();
}

function generate({ count = state.colours.length, keepAll = false } = {}) {
  snapshot();
  const slots = Array.from({ length: count }, (_, i) =>
    (keepAll || state.locked[i]) ? state.colours[i] ?? null : null);
  const result = generatePalette({ count, scheme: state.scheme, slots });
  state.colours = result.colours;
  state.locked = Array.from({ length: count }, (_, i) => Boolean(state.locked[i]));
  state.usedScheme = result.scheme;
  render();
}

function addColour() {
  if (state.colours.length >= MAX_COLOURS) return;
  // Keep every current colour and fill the new slot from the harmony.
  generate({ count: state.colours.length + 1, keepAll: true });
}

function removeColour(index) {
  if (state.colours.length <= MIN_COLOURS) return;
  snapshot();
  state.colours.splice(index, 1);
  state.locked.splice(index, 1);
  render();
}

function undo() {
  const prev = undoStack.pop();
  if (!prev) return;
  Object.assign(state, prev);
  render();
}

// ---------- Rendering ----------

function render() {
  const n = state.colours.length;
  els.palette.replaceChildren(...state.colours.map((hex, i) => renderSwatch(hex, i)));
  els.count.value = n;
  els.countUp.disabled = n >= MAX_COLOURS;
  els.countDown.disabled = n <= MIN_COLOURS;
  els.undo.disabled = undoStack.length === 0;

  const s = SCHEMES[state.usedScheme];
  els.schemeNote.textContent = s ? `${s.label}: ${s.description}` : '';
  if (state.locked.some(Boolean) && s) els.schemeNote.textContent += ' Built around the first locked colour.';

  const hash = state.colours.map((c, i) => c.slice(1) + (state.locked[i] ? '!' : '')).join('-');
  window.history.replaceState(null, '', `#${hash}`);
}

function renderSwatch(hex, i) {
  const node = els.template.content.firstElementChild.cloneNode(true);
  const rgb = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(rgb);
  const locked = state.locked[i];

  node.style.setProperty('--swatch', hex);
  node.classList.toggle('on-light', prefersDarkText(hex));
  node.classList.toggle('is-locked', locked);
  node.setAttribute('aria-label', `Colour ${i + 1}, ${hex}${locked ? ', locked' : ''}`);

  const lock = node.querySelector('.lock');
  lock.innerHTML = locked ? LOCK_ICON : UNLOCK_ICON;
  lock.setAttribute('aria-pressed', String(locked));
  lock.title = locked ? 'Unlock colour' : 'Lock colour';
  lock.setAttribute('aria-label', `${locked ? 'Unlock' : 'Lock'} ${hex}`);
  lock.addEventListener('click', () => {
    state.locked[i] = !state.locked[i];
    render();
  });

  const picker = node.querySelector('.picker');
  picker.value = hex.toLowerCase();
  picker.setAttribute('aria-label', `Pick a colour to replace ${hex}`);
  picker.addEventListener('focus', snapshot, { once: true });
  picker.addEventListener('input', () => {
    // A colour the user picks is locked, so Generate keeps it.
    state.colours[i] = normaliseHex(picker.value);
    state.locked[i] = true;
    updateSwatchInPlace(node, i);
  });
  picker.addEventListener('change', render);

  const remove = node.querySelector('.remove');
  remove.hidden = state.colours.length <= MIN_COLOURS;
  remove.setAttribute('aria-label', `Remove ${hex}`);
  remove.addEventListener('click', () => removeColour(i));

  const hexBtn = node.querySelector('.hex');
  hexBtn.textContent = hex.slice(1);
  hexBtn.setAttribute('aria-label', `Copy ${hex}`);
  hexBtn.addEventListener('click', () => copy(hex, `Copied ${hex}`));

  node.querySelector('.values').innerHTML =
    `<span>RGB ${rgb.join(', ')}</span><span>HSL ${h}°, ${s}%, ${l}%</span>`;
  return node;
}

// While the native picker is open, update the swatch without rebuilding it,
// so the picker stays attached.
function updateSwatchInPlace(node, i) {
  const hex = state.colours[i];
  const rgb = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(rgb);
  node.style.setProperty('--swatch', hex);
  node.classList.toggle('on-light', prefersDarkText(hex));
  node.classList.add('is-locked');
  node.querySelector('.lock').innerHTML = LOCK_ICON;
  node.querySelector('.hex').textContent = hex.slice(1);
  node.querySelector('.values').innerHTML =
    `<span>RGB ${rgb.join(', ')}</span><span>HSL ${h}°, ${s}%, ${l}%</span>`;
}

// ---------- Clipboard and toast ----------

async function copy(text, message) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(message);
}

let toastTimer;
function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1600);
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Text export ----------

function openTextExport() {
  els.tabs.replaceChildren(...Object.entries(TEXT_FORMATS).map(([key, f]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = f.label;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(key === state.format));
    b.addEventListener('click', () => { state.format = key; openTextExport(); });
    return b;
  }));
  els.output.value = formatPalette(state.colours, state.format);
  if (!els.dialog.open) els.dialog.showModal();
}

// ---------- PNG export ----------

function exportPng() {
  const W = 1600, H = 1000, PAD = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const n = state.colours.length;
  const colW = W / n;
  const mono = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  state.colours.forEach((hex, i) => {
    const x = Math.round(i * colW);
    ctx.fillStyle = hex;
    ctx.fillRect(x, 0, Math.ceil(colW) + 1, H);

    const ink = prefersDarkText(hex) ? 'rgba(17,17,17,0.9)' : 'rgba(255,255,255,0.95)';
    const rgb = hexToRgb(hex);
    ctx.fillStyle = ink;
    ctx.font = `600 ${n > 4 ? 40 : 48}px ${mono}`;
    ctx.fillText(hex, x + 36, H - PAD - 44);
    ctx.globalAlpha = 0.75;
    ctx.font = `400 22px ${sans}`;
    ctx.fillText(`RGB ${rgb.join(', ')}`, x + 36, H - PAD);
    ctx.globalAlpha = 1;
  });

  canvas.toBlob((blob) => {
    download(blob, `palette-${state.colours.map((c) => c.slice(1)).join('-')}.png`);
    toast('PNG saved');
  }, 'image/png');
}

// ---------- Start-up ----------

function readHash() {
  const parts = decodeURIComponent(location.hash.slice(1)).split('-').filter(Boolean);
  const colours = [], locked = [];
  for (const p of parts.slice(0, MAX_COLOURS)) {
    const hex = normaliseHex(p.replace('!', ''));
    if (!hex) return null;
    colours.push(hex);
    locked.push(p.endsWith('!'));
  }
  return colours.length >= MIN_COLOURS ? { colours, locked } : null;
}

function init() {
  els.scheme.append(new Option('Auto (any harmony)', 'auto'),
    ...Object.entries(SCHEMES).map(([key, s]) => new Option(s.label, key)));

  const shared = readHash();
  if (shared) {
    Object.assign(state, shared);
    render();
  } else {
    generate({ count: 5 });
    undoStack.length = 0;
    render();
  }

  els.scheme.addEventListener('change', () => { state.scheme = els.scheme.value; generate(); });
  els.generate.addEventListener('click', () => generate());
  els.countUp.addEventListener('click', addColour);
  els.countDown.addEventListener('click', () => {
    // Remove the last unlocked colour, or the last colour if all are locked.
    const i = state.locked.lastIndexOf(false);
    removeColour(i === -1 ? state.colours.length - 1 : i);
  });
  els.undo.addEventListener('click', undo);
  els.exportText.addEventListener('click', openTextExport);
  els.exportPng.addEventListener('click', exportPng);
  els.copyText.addEventListener('click', () => copy(els.output.value, 'Copied to clipboard'));
  els.downloadText.addEventListener('click', () => {
    const ext = TEXT_FORMATS[state.format].ext;
    download(new Blob([els.output.value], { type: 'text/plain' }), `palette.${ext}`);
  });

  document.addEventListener('keydown', (e) => {
    if (els.dialog.open) return;
    const tag = document.activeElement?.tagName;
    if (e.code === 'Space' && !['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(tag)) {
      e.preventDefault();
      generate();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && tag !== 'INPUT') {
      e.preventDefault();
      undo();
    }
  });
}

init();
