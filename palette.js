// Colour maths (sRGB, HSL, OKLab/OKLCH) and harmony-based palette generation.
// Pure functions with no DOM access, so they run in the browser and in Node tests.

export const MIN_COLOURS = 2;
export const MAX_COLOURS = 6;

// ---------- Basic conversions ----------

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrapHue = (h) => ((h % 360) + 360) % 360;

export function normaliseHex(input) {
  let s = String(input).trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return '#' + s.toUpperCase();
}

export function hexToRgb(hex) {
  const s = normaliseHex(hex).slice(1);
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}

export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [Math.round(h * 60) % 360, Math.round(s * 100), Math.round(l * 100)];
}

// ---------- OKLab / OKLCH (perceptual colour space) ----------

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function rgbToOklab([r8, g8, b8]) {
  const [r, g, b] = [r8, g8, b8].map((v) => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// Returns linear sRGB (may fall outside 0..1 when the colour is out of gamut).
function oklabToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function hexToOklch(hex) {
  const [L, a, b] = rgbToOklab(hexToRgb(hex));
  return { l: L, c: Math.hypot(a, b), h: wrapHue((Math.atan2(b, a) * 180) / Math.PI) };
}

const lchToLab = ({ l, c, h }) => [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
const inGamut = (lin) => lin.every((v) => v >= -1e-4 && v <= 1 + 1e-4);

// Converts OKLCH to hex. Out-of-gamut colours keep their lightness and hue
// and lose chroma until they fit in sRGB.
export function oklchToHex(lch) {
  const l = clamp(lch.l, 0, 1);
  let lin = oklabToLinear(lchToLab({ ...lch, l }));
  if (!inGamut(lin)) {
    let lo = 0, hi = lch.c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklabToLinear(lchToLab({ l, c: mid, h: lch.h })))) lo = mid; else hi = mid;
    }
    lin = oklabToLinear(lchToLab({ l, c: lo, h: lch.h }));
  }
  return rgbToHex(lin.map((v) => clamp(fromLinear(clamp(v, 0, 1)), 0, 1) * 255));
}

// Perceptual distance between two colours (Euclidean distance in OKLab).
export function colourDistance(hexA, hexB) {
  const a = rgbToOklab(hexToRgb(hexA)), b = rgbToOklab(hexToRgb(hexB));
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

// True when dark text reads better than white text on this colour.
export function prefersDarkText(hex) {
  return rgbToOklab(hexToRgb(hex))[0] > 0.68;
}

// ---------- Harmony schemes ----------

const jitter = (rng, amount) => (rng() * 2 - 1) * amount;

// Lightness shift for each repeat of a hue set, so repeated hues become tints and shades.
const LIGHT_STEPS = [0, -0.24, 0.2, -0.36, 0.3, 0.1];

function hueSet(offsets) {
  return (base, n, rng) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const round = Math.floor(i / offsets.length);
      out.push({
        l: clamp(base.l + LIGHT_STEPS[round] + jitter(rng, 0.03), 0.2, 0.96),
        c: base.c * (round === 0 ? 1 : 0.75) * (0.85 + rng() * 0.3),
        h: wrapHue(base.h + offsets[i % offsets.length] + jitter(rng, 5)),
      });
    }
    return out;
  };
}

export const SCHEMES = {
  analogous: {
    label: 'Analogous',
    description: 'Neighbouring hues on the colour wheel. Calm and cohesive.',
    roles: [-50, -25, 0, 25, 50],
    build(base, n, rng) {
      const span = Math.min(25 * (n - 1), 110);
      const lights = [0.04, -0.12, 0.1, -0.2, 0.16, -0.06];
      return Array.from({ length: n }, (_, i) => ({
        l: clamp(base.l + lights[i] + jitter(rng, 0.03), 0.2, 0.96),
        c: base.c * (0.85 + rng() * 0.3),
        h: wrapHue(base.h - span / 2 + (n === 1 ? 0 : (i * span) / (n - 1))),
      }));
    },
  },
  monochromatic: {
    label: 'Monochromatic',
    description: 'One hue in several tints and shades. Simple and elegant.',
    roles: [0],
    build(base, n, rng) {
      // One random lightness in each of n equal bands, dark to light, so the
      // colours stay spread out but differ every time.
      return Array.from({ length: n }, (_, i) => {
        const t = (i + 0.15 + rng() * 0.7) / n;
        return {
          l: 0.2 + t * 0.76,
          c: Math.max(0.02, base.c * (0.6 + rng() * 0.6) * (1 - Math.abs(t - 0.45) * 1.1)),
          h: wrapHue(base.h + jitter(rng, 3)),
        };
      });
    },
  },
  complementary: {
    label: 'Complementary',
    description: 'Two hues opposite each other (180°). High contrast.',
    roles: [0, 180],
    build: hueSet([0, 180]),
  },
  splitComplementary: {
    label: 'Split complementary',
    description: 'A hue plus the two hues beside its complement (150° and 210°).',
    roles: [0, 150, 210],
    build: hueSet([0, 150, 210]),
  },
  triadic: {
    label: 'Triadic',
    description: 'Three hues spaced evenly, 120° apart. Vibrant and balanced.',
    roles: [0, 120, 240],
    build: hueSet([0, 120, 240]),
  },
  square: {
    label: 'Square (tetradic)',
    description: 'Four hues spaced evenly, 90° apart. Rich and varied.',
    roles: [0, 90, 180, 270],
    build: hueSet([0, 90, 180, 270]),
  },
};

export const SCHEME_KEYS = Object.keys(SCHEMES);

function randomBase(rng) {
  return { l: 0.5 + rng() * 0.3, c: 0.09 + rng() * 0.1, h: rng() * 360 };
}

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

// Base colour for a palette built around a locked colour. The locked colour
// keeps its hue in the harmony, but takes a random role in it (for example
// either side of a split complementary), and the base lightness and chroma are
// new each time. Without this, the free colours barely change between runs.
function anchoredBase(anchorHex, scheme, rng) {
  const a = hexToOklch(anchorHex);
  // A near-grey anchor has no useful hue, so the other colours get their own.
  if (a.c < 0.04) return { l: 0.4 + rng() * 0.4, c: 0.08 + rng() * 0.1, h: rng() * 360 };
  return {
    l: 0.4 + rng() * 0.4,
    c: clamp(a.c * (0.7 + rng() * 0.6), 0.05, 0.25),
    h: wrapHue(a.h - pick(SCHEMES[scheme].roles, rng)),
  };
}

/**
 * Generates a palette.
 * @param {object} opts
 * @param {number} opts.count  Number of colours (2 to 6).
 * @param {string} opts.scheme A key of SCHEMES, or 'auto' to pick one at random.
 * @param {(string|null)[]} opts.slots Locked hex values by position; null for free slots.
 * @param {() => number} opts.rng Random source, 0 <= x < 1.
 * @returns {{colours: string[], scheme: string}}
 */
export function generatePalette({ count, scheme = 'auto', slots = [], rng = Math.random }) {
  const n = clamp(Math.round(count), MIN_COLOURS, MAX_COLOURS);
  const used = SCHEMES[scheme] ? scheme : pick(SCHEME_KEYS, rng);
  const fixed = Array.from({ length: n }, (_, i) => (slots[i] ? normaliseHex(slots[i]) : null));
  const locked = fixed.filter(Boolean);

  // The first locked colour anchors the harmony.
  const base = locked.length ? anchoredBase(locked[0], used, rng) : randomBase(rng);

  const candidates = SCHEMES[used].build(base, n, rng).map(oklchToHex);

  // Each locked colour takes the place of the candidate closest to it.
  for (const hex of locked) {
    let best = 0;
    candidates.forEach((c, i) => {
      if (colourDistance(c, hex) < colourDistance(candidates[best], hex)) best = i;
    });
    candidates.splice(best, 1);
  }

  let next = 0;
  return { colours: fixed.map((hex) => hex ?? candidates[next++]), scheme: used };
}

// ---------- Text export ----------

export const TEXT_FORMATS = {
  hex: { label: 'Hex list', ext: 'txt' },
  css: { label: 'CSS variables', ext: 'css' },
  scss: { label: 'SCSS variables', ext: 'scss' },
  json: { label: 'JSON', ext: 'json' },
};

export function formatPalette(colours, format = 'hex') {
  switch (format) {
    case 'css':
      return `:root {\n${colours.map((c, i) => `  --colour-${i + 1}: ${c};`).join('\n')}\n}\n`;
    case 'scss':
      return colours.map((c, i) => `$colour-${i + 1}: ${c};`).join('\n') + '\n';
    case 'json':
      return JSON.stringify(
        colours.map((hex) => ({ hex, rgb: hexToRgb(hex), hsl: rgbToHsl(hexToRgb(hex)) })),
        null,
        2,
      ) + '\n';
    default:
      return colours.join('\n') + '\n';
  }
}
