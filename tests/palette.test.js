// Tests for the colour maths and palette generation in palette.js. Run with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normaliseHex, hexToRgb, rgbToHex, rgbToHsl, hexToOklch, oklchToHex, colourDistance,
  prefersDarkText, generatePalette, formatPalette, SCHEME_KEYS,
} from '../palette.js';

// Small seeded random source so results repeat.
function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const HEX = /^#[0-9A-F]{6}$/;

test('normaliseHex accepts short, long and unprefixed forms', () => {
  assert.equal(normaliseHex('abc'), '#AABBCC');
  assert.equal(normaliseHex('#1e3a5f'), '#1E3A5F');
  assert.equal(normaliseHex('zzz'), null);
  assert.equal(normaliseHex('#12345'), null);
});

test('hex and RGB round-trip', () => {
  assert.deepEqual(hexToRgb('#FF8000'), [255, 128, 0]);
  assert.equal(rgbToHex([255, 128, 0]), '#FF8000');
});

test('rgbToHsl gives known values', () => {
  assert.deepEqual(rgbToHsl([255, 0, 0]), [0, 100, 50]);
  assert.deepEqual(rgbToHsl([128, 128, 128]), [0, 0, 50]);
});

test('OKLCH round-trips in-gamut colours exactly', () => {
  for (const hex of ['#000000', '#FFFFFF', '#1E3A5F', '#E4572E', '#7FB069', '#F3A712']) {
    assert.equal(oklchToHex(hexToOklch(hex)), hex);
  }
});

test('out-of-gamut OKLCH is mapped into sRGB', () => {
  assert.match(oklchToHex({ l: 0.7, c: 0.5, h: 140 }), HEX);
});

test('complementary hue is about 180 degrees away', () => {
  const rng = seeded(7);
  const { colours } = generatePalette({ count: 2, scheme: 'complementary', rng });
  const [a, b] = colours.map(hexToOklch);
  const diff = Math.abs(((a.h - b.h + 360) % 360) - 180);
  assert.ok(diff < 15, `hue difference off by ${diff}`);
});

test('every scheme gives the requested number of valid hex colours', () => {
  for (const scheme of [...SCHEME_KEYS, 'auto']) {
    for (let n = 2; n <= 6; n++) {
      const { colours, scheme: used } = generatePalette({ count: n, scheme, rng: seeded(n) });
      assert.equal(colours.length, n);
      colours.forEach((c) => assert.match(c, HEX));
      assert.ok(SCHEME_KEYS.includes(used));
    }
  }
});

test('count is limited to 2 to 6', () => {
  assert.equal(generatePalette({ count: 10, rng: seeded(1) }).colours.length, 6);
  assert.equal(generatePalette({ count: 1, rng: seeded(1) }).colours.length, 2);
});

test('locked colours stay in their positions', () => {
  const slots = [null, '#1E3A5F', null, '#F3A712', null];
  for (const scheme of SCHEME_KEYS) {
    const { colours } = generatePalette({ count: 5, scheme, slots, rng: seeded(3) });
    assert.equal(colours[1], '#1E3A5F');
    assert.equal(colours[3], '#F3A712');
  }
});

test('monochromatic palette keeps the locked colour hue', () => {
  const { colours } = generatePalette({ count: 5, scheme: 'monochromatic', slots: ['#1E6FD9'], rng: seeded(9) });
  const base = hexToOklch('#1E6FD9').h;
  for (const c of colours.slice(1)) {
    const o = hexToOklch(c);
    if (o.c > 0.03) assert.ok(Math.abs(((o.h - base + 540) % 360) - 180) < 12, `${c} hue drifted`);
  }
});

test('a grey anchor still gives a coloured palette', () => {
  const { colours } = generatePalette({ count: 4, scheme: 'triadic', slots: ['#808080'], rng: seeded(5) });
  assert.ok(colours.slice(1).some((c) => hexToOklch(c).c > 0.05));
});

test('colourDistance and text contrast behave sensibly', () => {
  assert.equal(colourDistance('#123456', '#123456'), 0);
  assert.ok(colourDistance('#000000', '#FFFFFF') > 0.9);
  assert.equal(prefersDarkText('#FFFFFF'), true);
  assert.equal(prefersDarkText('#1E3A5F'), false);
});

test('text formats', () => {
  const cols = ['#112233', '#AABBCC'];
  assert.equal(formatPalette(cols, 'hex'), '#112233\n#AABBCC\n');
  assert.match(formatPalette(cols, 'css'), /--colour-2: #AABBCC;/);
  assert.match(formatPalette(cols, 'scss'), /^\$colour-1: #112233;/);
  assert.deepEqual(JSON.parse(formatPalette(cols, 'json'))[0].rgb, [17, 34, 51]);
});

test('free colours change between generations when a colour is locked', () => {
  // Regression: the locked colour fixed the whole harmony, so free colours only moved by a small jitter.
  for (const scheme of SCHEME_KEYS) {
    const slots = [null, '#DB527F', null, null, null];
    const runs = [11, 22, 33, 44].map((seed) => generatePalette({ count: 5, scheme, slots, rng: seeded(seed) }).colours);
    let total = 0, pairs = 0;
    for (let a = 0; a < runs.length; a++) {
      for (let b = a + 1; b < runs.length; b++) {
        for (const i of [0, 2, 3, 4]) { total += colourDistance(runs[a][i], runs[b][i]); pairs++; }
      }
    }
    const mean = total / pairs;
    // Before the fix every scheme moved 0.03 or less. Monochromatic has one hue, so it moves less.
    const needed = scheme === 'monochromatic' ? 0.04 : 0.09;
    assert.ok(mean > needed, `${scheme}: free colours moved only ${mean.toFixed(3)} on average`);
  }
});

test('free colours still follow the harmony of the locked colour', () => {
  const anchor = hexToOklch('#DB527F');
  for (const seed of [1, 2, 3, 4, 5]) {
    const { colours } = generatePalette({ count: 4, scheme: 'complementary', slots: ['#DB527F'], rng: seeded(seed) });
    for (const c of colours.slice(1)) {
      const o = hexToOklch(c);
      if (o.c < 0.03) continue;
      const d = Math.abs(((o.h - anchor.h + 540) % 360) - 180); // 0 = same hue, 180 = opposite
      assert.ok(d < 15 || d > 165, `${c} is ${d.toFixed(0)}° from the locked hue`);
    }
  }
});
