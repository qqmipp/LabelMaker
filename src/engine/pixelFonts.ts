import type { FontFamilyId, TextAlignMode } from '../types';

/**
 * Self-contained 1-bit pixel-grid bitmap font engine for narrow thermal tapes (6–19 mm).
 * Zero external font files, zero anti-aliasing blur, full ASCII + Nordic (ÅÄÖåäöØÆÉÜ) support.
 */

// 5×7 pixel bitmap glyphs encoded as 7 rows of 5-bit strings ('#' = black, '.' = white)
const FONT_5X7: Record<string, string[]> = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '#': ['.#.#.', '#####', '.#.#.', '.#.#.', '#####', '.#.#.', '.....'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '%': ['##..#', '##.#.', '..#..', '.#...', '#..##', '...##', '.....'],
  '&': ['.##..', '#..#.', '.##..', '#.#.#', '#..#.', '.##.#', '.....'],
  "'": ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '*': ['.....', '..#..', '#.#.#', '.###.', '#.#.#', '..#..', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  ',': ['.....', '.....', '.....', '.....', '..#..', '..#..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '..#..', '..#..'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '####.', '#...#', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  ';': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.#...'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '[': ['.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'],
  '\\': ['#....', '.#...', '.#...', '..#..', '...#.', '...#.', '....#'],
  ']': ['.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'],
  '^': ['..#..', '.#.#.', '#...#', '.....', '.....', '.....', '.....'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '`': ['.#...', '..#..', '.....', '.....', '.....', '.....', '.....'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.....', '.###.', '#....', '#....', '#...#', '.###.'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  f: ['..##.', '.#...', '####.', '.#...', '.#...', '.#...', '.#...'],
  g: ['.....', '.....', '.####', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'],
  j: ['...#.', '.....', '..##.', '...#.', '...#.', '#..#.', '.##..'],
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'],
  l: ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#...#', '#...#'],
  n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '.....', '####.', '#...#', '####.', '#....', '#....'],
  q: ['.....', '.....', '.####', '#...#', '.####', '....#', '....#'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#..#', '..##.'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '.....', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  '{': ['..##.', '.#...', '.#...', '#....', '.#...', '.#...', '..##.'],
  '|': ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  '}': ['.##..', '...#.', '...#.', '....#', '...#.', '...#.', '.##..'],
  '~': ['.....', '.#.#.', '#.#.#', '.....', '.....', '.....', '.....'],

  // Nordic & common thermal symbols
  Å: ['..#..', '.###.', '#...#', '#####', '#...#', '#...#', '#...#'],
  Ä: ['.#.#.', '.....', '.###.', '#...#', '#####', '#...#', '#...#'],
  Ö: ['.#.#.', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  Ü: ['.#.#.', '.....', '#...#', '#...#', '#...#', '#...#', '.###.'],
  É: ['...#.', '..#..', '#####', '#....', '####.', '#....', '#####'],
  Ø: ['.###.', '#..##', '#.#.#', '#.#.#', '##..#', '#...#', '.###.'],
  Æ: ['.####', '#.#..', '#.#..', '####.', '#.#..', '#.#..', '#.###'],
  å: ['..#..', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  ä: ['.#.#.', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  ö: ['.#.#.', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  ü: ['.#.#.', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  é: ['...#.', '..#..', '.###.', '#...#', '#####', '#....', '.###.'],
  ø: ['.....', '...#.', '.###.', '#.##.', '##.#.', '.###.', '.#...'],
  æ: ['.....', '.....', '.##.#', '...#.', '.####', '#.##.', '.###.'],
  '°': ['.##..', '#..#.', '.##..', '.....', '.....', '.....', '.....'],
  '·': ['.....', '.....', '.....', '..#..', '.....', '.....', '.....'],
  '–': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '—': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '×': ['.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'],
  '÷': ['..#..', '.....', '#####', '.....', '..#..', '.....', '.....'],
  '±': ['..#..', '#####', '..#..', '.....', '#####', '.....', '.....'],
  '€': ['..###', '.#...', '####.', '.#...', '####.', '.#...', '..###'],
};

// Ultra-compact 4×6 pixel bitmap font (uppercase/digits/punctuation; lowercase maps to clean small forms)
const FONT_4X6: Record<string, string[]> = {
  ' ': ['....', '....', '....', '....', '....', '....'],
  '!': ['.#..', '.#..', '.#..', '.#..', '....', '.#..'],
  '-': ['....', '....', '####', '....', '....', '....'],
  '.': ['....', '....', '....', '....', '....', '.#..'],
  ',': ['....', '....', '....', '....', '.#..', '#...'],
  ':': ['....', '.#..', '....', '....', '.#..', '....'],
  '/': ['...#', '..#.', '..#.', '.#..', '#...', '....'],
  '+': ['....', '.#..', '###.', '.#..', '....', '....'],
  '#': ['.#.#', '####', '.#.#', '####', '.#.#', '....'],
  '·': ['....', '....', '.#..', '....', '....', '....'],
  '°': ['##..', '##..', '....', '....', '....', '....'],
  '(': ['..#.', '.#..', '.#..', '.#..', '..#.', '....'],
  ')': ['.#..', '..#.', '..#.', '..#.', '.#..', '....'],
  '0': ['.##.', '#..#', '#.##', '##.#', '#..#', '.##.'],
  '1': ['.#..', '##..', '.#..', '.#..', '.#..', '###.'],
  '2': ['###.', '...#', '.##.', '#...', '#...', '####'],
  '3': ['###.', '...#', '.##.', '...#', '...#', '###.'],
  '4': ['#..#', '#..#', '####', '...#', '...#', '...#'],
  '5': ['####', '#...', '###.', '...#', '...#', '###.'],
  '6': ['.##.', '#...', '###.', '#..#', '#..#', '.##.'],
  '7': ['####', '...#', '..#.', '.#..', '.#..', '.#..'],
  '8': ['.##.', '#..#', '.##.', '#..#', '#..#', '.##.'],
  '9': ['.##.', '#..#', '.###', '...#', '..#.', '.##.'],
  A: ['.##.', '#..#', '####', '#..#', '#..#', '#..#'],
  B: ['###.', '#..#', '###.', '#..#', '#..#', '###.'],
  C: ['.##.', '#..#', '#...', '#...', '#..#', '.##.'],
  D: ['###.', '#..#', '#..#', '#..#', '#..#', '###.'],
  E: ['####', '#...', '###.', '#...', '#...', '####'],
  F: ['####', '#...', '###.', '#...', '#...', '#...'],
  G: ['.##.', '#...', '#.##', '#..#', '#..#', '.##.'],
  H: ['#..#', '#..#', '####', '#..#', '#..#', '#..#'],
  I: ['###.', '.#..', '.#..', '.#..', '.#..', '###.'],
  J: ['..##', '...#', '...#', '#..#', '#..#', '.##.'],
  K: ['#..#', '#.#.', '##..', '#.#.', '#..#', '#..#'],
  L: ['#...', '#...', '#...', '#...', '#...', '####'],
  M: ['#..#', '####', '####', '#..#', '#..#', '#..#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#', '#..#'],
  O: ['.##.', '#..#', '#..#', '#..#', '#..#', '.##.'],
  P: ['###.', '#..#', '###.', '#...', '#...', '#...'],
  Q: ['.##.', '#..#', '#..#', '#.##', '.###', '...#'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#', '#..#'],
  S: ['.###', '#...', '.##.', '...#', '...#', '###.'],
  T: ['####', '.#..', '.#..', '.#..', '.#..', '.#..'],
  U: ['#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
  V: ['#..#', '#..#', '#..#', '#..#', '.##.', '.##.'],
  W: ['#..#', '#..#', '#..#', '####', '####', '#..#'],
  X: ['#..#', '.##.', '.##.', '.##.', '#..#', '#..#'],
  Y: ['#..#', '#..#', '.##.', '.#..', '.#..', '.#..'],
  Z: ['####', '..#.', '.#..', '#...', '#...', '####'],
  Å: ['.##.', '....', '.##.', '####', '#..#', '#..#'],
  Ä: ['#..#', '....', '.##.', '####', '#..#', '#..#'],
  Ö: ['#..#', '....', '.##.', '#..#', '#..#', '.##.'],
  Ü: ['#..#', '....', '#..#', '#..#', '#..#', '.##.'],
};

export function isPixelBitmapFont(fontFamily?: FontFamilyId): boolean {
  return (
    fontFamily === 'pixel_4x6' ||
    fontFamily === 'pixel_5x7' ||
    fontFamily === 'pixel_6x8' ||
    fontFamily === 'pixel_7x9'
  );
}

const EMOJI_FONT_STACK =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Segoe UI Symbol", "Apple Symbols", sans-serif';

const SYMBOL_FALLBACK_STACK =
  '"Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols 2", "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji"';

export function getVectorFontStack(fontFamily?: FontFamilyId): string {
  switch (fontFamily) {
    case 'condensed':
      return `"Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif, ${SYMBOL_FALLBACK_STACK}`;
    case 'mono':
      return `"JetBrains Mono", "SFMono-Regular", Menlo, Consolas, ui-monospace, monospace, ${SYMBOL_FALLBACK_STACK}`;
    case 'rounded':
      return `"Plus Jakarta Sans", "SF Pro Rounded", "Arial Rounded MT Bold", "DM Sans", sans-serif, ${SYMBOL_FALLBACK_STACK}`;
    case 'serif':
      return `Georgia, "Times New Roman", Times, serif, ${SYMBOL_FALLBACK_STACK}`;
    case 'sans':
    default:
      return `system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif, ${SYMBOL_FALLBACK_STACK}`;
  }
}

// Reusable Intl.Segmenter for accurate Unicode grapheme clusters (handles ZWJ emojis, skin tones, VS16, flags)
let cachedSegmenter: { segment: (input: string) => Iterable<{ segment: string }> } | null | undefined;

export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  if (cachedSegmenter === undefined) {
    try {
      const Seg = (Intl as unknown as {
        Segmenter?: new (
          locale?: string,
          opts?: { granularity: 'grapheme' }
        ) => { segment: (input: string) => Iterable<{ segment: string }> };
      }).Segmenter;
      cachedSegmenter = Seg ? new Seg(undefined, { granularity: 'grapheme' }) : null;
    } catch {
      cachedSegmenter = null;
    }
  }
  if (cachedSegmenter) {
    const out: string[] = [];
    for (const part of cachedSegmenter.segment(text)) {
      out.push(part.segment);
    }
    return out;
  }

  // Fallback grapheme combiner (ZWJ, variation selectors, skin-tone modifiers, keycap, regional flags)
  const cps = Array.from(text);
  const out: string[] = [];
  for (let i = 0; i < cps.length; i++) {
    let cur = cps[i];
    while (i + 1 < cps.length) {
      const next = cps[i + 1];
      const nextCode = next.codePointAt(0) || 0;
      const curCode = cur.codePointAt(0) || 0;
      const isModifier =
        nextCode === 0xfe0f ||
        nextCode === 0xfe0e ||
        nextCode === 0x20e3 ||
        (nextCode >= 0x1f3fb && nextCode <= 0x1f3ff) ||
        (nextCode >= 0x0300 && nextCode <= 0x036f);
      const isZwj = nextCode === 0x200d;
      const isFlagPair =
        cur.length === 2 &&
        curCode >= 0x1f1e6 &&
        curCode <= 0x1f1ff &&
        nextCode >= 0x1f1e6 &&
        nextCode <= 0x1f1ff;

      if (isZwj && i + 2 < cps.length) {
        cur += next + cps[i + 2];
        i += 2;
      } else if (isModifier || isFlagPair) {
        cur += next;
        i += 1;
        if (isFlagPair) break;
      } else {
        break;
      }
    }
    out.push(cur);
  }
  return out;
}

const RE_EXTENDED_PICTOGRAPHIC = /\p{Extended_Pictographic}/u;
const RE_REGIONAL_INDICATOR = /[\u{1F1E6}-\u{1F1FF}]/u;

export function isEmojiGrapheme(grapheme: string): boolean {
  if (!grapheme) return false;
  if (grapheme.includes('\uFE0E')) return false; // Explicit text presentation
  if (grapheme.includes('\uFE0F') || grapheme.includes('\u20E3')) return true;
  if (RE_EXTENDED_PICTOGRAPHIC.test(grapheme)) return true;
  if (RE_REGIONAL_INDICATOR.test(grapheme)) return true;
  return false;
}

const graphemeCanvasCache = new Map<string, HTMLCanvasElement | null>();

/**
 * Renders a single emoji or fallback Unicode grapheme into a tightly-cropped,
 * 1-bit monochrome canvas (#000000 ink on transparent background) optimized for
 * 180 DPI thermal tape.
 *
 * Unlike naive red-channel/luminance thresholding (which erases bright yellow/red
 * color emojis like 😀, ⭐, ⚡, ❤️, 🔥), this inspects alpha + luminance + chroma
 * to preserve crisp 1 px silhouettes, dark internal details (eyes, smile, !),
 * white badge cutouts (✅, ⛔, ℹ️), and solid saturated bright icons (⭐, ⚡).
 */
export function renderThermalGraphemeCanvas(
  grapheme: string,
  targetH: number,
  bold = false,
  preferredStack?: string
): HTMLCanvasElement | null {
  const safeH = Math.max(6, Math.min(256, Math.round(targetH)));
  const isEmoji = isEmojiGrapheme(grapheme);
  const cacheKey = `${grapheme}|${safeH}|${bold ? 1 : 0}|${isEmoji ? 'E' : preferredStack || 'S'}`;
  if (graphemeCanvasCache.has(cacheKey)) {
    return graphemeCanvasCache.get(cacheKey) || null;
  }

  const drawPx = Math.max(8, Math.round(safeH * (isEmoji ? 0.94 : 0.92)));
  const pad = Math.max(6, Math.ceil(drawPx * 0.55));
  const boxW = Math.ceil(drawPx * 2.2) + pad * 2;
  const boxH = Math.ceil(drawPx * 1.8) + pad * 2;

  const scratch = document.createElement('canvas');
  scratch.width = boxW;
  scratch.height = boxH;
  const sctx = scratch.getContext('2d', { willReadFrequently: true })!;
  sctx.clearRect(0, 0, boxW, boxH);
  sctx.fillStyle = '#000000';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  const weight = !isEmoji && bold ? '700 ' : '';
  const fontStack = isEmoji
    ? EMOJI_FONT_STACK
    : preferredStack || `system-ui, -apple-system, "Segoe UI", sans-serif, ${SYMBOL_FALLBACK_STACK}`;
  sctx.font = `${weight}${drawPx}px ${fontStack}`;
  sctx.fillText(grapheme, boxW / 2, boxH / 2);

  const rawData = sctx.getImageData(0, 0, boxW, boxH).data;
  let minX = boxW;
  let minY = boxH;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < boxH; y++) {
    for (let x = 0; x < boxW; x++) {
      if (rawData[(y * boxW + x) * 4 + 3] >= 36) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    graphemeCanvasCache.set(cacheKey, null);
    return null;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  // Scale cleanly to fit within targetH while preserving aspect ratio
  const scale = cropH > safeH ? safeH / cropH : 1;
  const outW = Math.max(2, Math.round(cropW * scale));
  const outH = Math.max(2, Math.round(cropH * scale));

  const work = document.createElement('canvas');
  work.width = outW;
  work.height = outH;
  const wctx = work.getContext('2d', { willReadFrequently: true })!;
  wctx.clearRect(0, 0, outW, outH);
  wctx.imageSmoothingEnabled = scale < 1;
  wctx.drawImage(scratch, minX, minY, cropW, cropH, 0, 0, outW, outH);

  const idata = wctx.getImageData(0, 0, outW, outH);
  const d = idata.data;
  const totalPx = outW * outH;
  const alphaCut = safeH <= 14 ? 72 : 90;

  const opaque = new Uint8Array(totalPx);
  const lumArr = new Uint8Array(totalPx);
  const chromaArr = new Uint8Array(totalPx);

  let opaqueCount = 0;
  let coloredCount = 0;
  let darkCount = 0;

  for (let p = 0; p < totalPx; p++) {
    const idx = p * 4;
    const a = d[idx + 3];
    if (a >= alphaCut) {
      opaque[p] = 1;
      opaqueCount++;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      lumArr[p] = lum;
      chromaArr[p] = chroma;
      if (chroma > 22) coloredCount++;
      if (lum < 150) darkCount++;
    }
  }

  if (opaqueCount === 0) {
    graphemeCanvasCache.set(cacheKey, null);
    return null;
  }

  // Case A: Monochrome black/gray symbol (e.g. ★, ✓, →, Ω, µ, ♠, Cyrillic/CJK fallback)
  const isMonochromeInk = !isEmoji || (coloredCount / opaqueCount < 0.08 && darkCount / opaqueCount > 0.72);

  if (isMonochromeInk) {
    for (let p = 0; p < totalPx; p++) {
      const idx = p * 4;
      if (opaque[p]) {
        d[idx] = 0;
        d[idx + 1] = 0;
        d[idx + 2] = 0;
        d[idx + 3] = 255;
      } else {
        d[idx + 3] = 0;
      }
    }
  } else {
    // Case B: Full-color / light emoji — smart 1-bit thermal conversion
    const edge = new Uint8Array(totalPx);
    let interiorCount = 0;
    let interiorDarkCount = 0;
    let interiorChromaSum = 0;

    for (let y = 0; y < outH; y++) {
      for (let x = 0; x < outW; x++) {
        const p = y * outW + x;
        if (!opaque[p]) continue;
        const isBorder =
          x === 0 ||
          y === 0 ||
          x === outW - 1 ||
          y === outH - 1 ||
          !opaque[p - 1] ||
          !opaque[p + 1] ||
          !opaque[p - outW] ||
          !opaque[p + outW];
        if (isBorder) {
          edge[p] = 1;
        } else {
          interiorCount++;
          interiorChromaSum += chromaArr[p];
          if (lumArr[p] < 148) interiorDarkCount++;
        }
      }
    }

    const avgInteriorChroma = interiorCount > 0 ? interiorChromaSum / interiorCount : 0;
    const minDetailedDark = Math.max(2, interiorCount * 0.05);

    // 1) Multi-tone detailed emoji (e.g. 😀, ⚠️, 🔥, 🏠, ☕, 🐝): crisp 1px silhouette outline + dark internal details
    // 2) Rich dark/medium colored emoji (e.g. ❤️, 🌿, ✅, ⛔, ℹ️, 🌶️): solid black body while preserving bright white cutouts
    // 3) Uniform bright emoji (e.g. ⭐, ⚡, ☀️ vs ☁️, ✉️): saturated fills solid black; white/silver uses crisp outline + folds
    const mode: 'detailed' | 'solid_cutout' | 'bright_saturated' | 'white_outline' =
      interiorDarkCount >= minDetailedDark && interiorDarkCount <= interiorCount * 0.85
        ? 'detailed'
        : interiorDarkCount > interiorCount * 0.85
          ? 'solid_cutout'
          : avgInteriorChroma >= 28
            ? 'bright_saturated'
            : 'white_outline';

    for (let p = 0; p < totalPx; p++) {
      const idx = p * 4;
      if (!opaque[p]) {
        d[idx + 3] = 0;
        continue;
      }
      let isBlack = false;
      if (mode === 'detailed') {
        isBlack = edge[p] === 1 || lumArr[p] < 148;
      } else if (mode === 'solid_cutout') {
        isBlack = edge[p] === 1 || lumArr[p] < 210;
      } else if (mode === 'bright_saturated') {
        isBlack = edge[p] === 1 || lumArr[p] < 245;
      } else {
        isBlack = edge[p] === 1 || lumArr[p] < 185;
      }

      if (isBlack) {
        d[idx] = 0;
        d[idx + 1] = 0;
        d[idx + 2] = 0;
        d[idx + 3] = 255;
      } else {
        d[idx + 3] = 0;
      }
    }
  }

  wctx.putImageData(idata, 0, 0);

  if (graphemeCanvasCache.size >= 256) {
    const oldest = graphemeCanvasCache.keys().next().value;
    if (oldest !== undefined) graphemeCanvasCache.delete(oldest);
  }
  graphemeCanvasCache.set(cacheKey, work);
  return work;
}

function lookupPixelGlyph(
  grapheme: string,
  fontFamily: FontFamilyId
): { rows: string[]; glyphW: number; glyphH: number } | null {
  if (isEmojiGrapheme(grapheme) || grapheme.length > 1) return null;

  if (fontFamily === 'pixel_4x6') {
    const upper = grapheme.toUpperCase();
    const g = FONT_4X6[grapheme] || FONT_4X6[upper] || FONT_5X7[grapheme] || FONT_5X7[upper];
    if (g && g.length === 6) {
      return { rows: g, glyphW: 4, glyphH: 6 };
    }
    if (g) {
      return { rows: g.slice(0, 6), glyphW: g[0].length, glyphH: 6 };
    }
    return null;
  }

  const g = FONT_5X7[grapheme] || FONT_5X7[grapheme.toUpperCase()];
  if (!g) return null;
  return { rows: g, glyphW: 5, glyphH: 7 };
}

/**
 * Renders text onto a crisp 1-bit monochrome canvas using integer-aligned pixel grids.
 * Any emoji or Unicode character outside the bitmap table is seamlessly rendered inline
 * via the 1-bit thermal emoji/symbol rasterizer at the exact pixel-font line height.
 */
export function renderPixelFontCanvas(
  text: string,
  fontFamily: FontFamilyId,
  targetPx: number,
  bold: boolean,
  align: TextAlignMode
): HTMLCanvasElement | null {
  const raw = (text ?? '').replace(/\r/g, '');
  const lines = raw.split('\n');
  if (lines.every((l) => l.trim().length === 0)) return null;

  const is4x6 = fontFamily === 'pixel_4x6';
  const is6x8 = fontFamily === 'pixel_6x8';
  const is7x9 = fontFamily === 'pixel_7x9';

  const baseH = is4x6 ? 6 : is7x9 ? 9 : is6x8 ? 8 : 7;
  // Choose crisp integer pixel scale matching requested height
  const scale = Math.max(1, Math.min(24, Math.round(targetPx / baseH)));
  const thickenX = is7x9 || (bold && !is4x6) ? 1 : 0;
  const thickenY = is7x9 ? 1 : 0;
  const charGap = (is6x8 || is7x9 ? 2 : 1) * scale;
  const lineGap = Math.max(1, Math.round(scale * (is4x6 ? 1.5 : 2)));
  const rowH = (baseH + thickenY) * scale;

  type PixelCell =
    | { kind: 'bitmap'; ch: string; rows: string[]; glyphW: number; cellW: number }
    | { kind: 'fallback'; canvas: HTMLCanvasElement; cellW: number };

  const lineGlyphs = lines.map((line) => {
    const graphemes = splitGraphemes(line);
    const items: PixelCell[] = [];

    for (const g of graphemes) {
      const m = lookupPixelGlyph(g, fontFamily);
      if (m) {
        const cellW = (m.glyphW + (g === ' ' ? 0 : thickenX)) * scale;
        items.push({ kind: 'bitmap', ch: g, rows: m.rows, glyphW: m.glyphW, cellW });
      } else {
        const fb = renderThermalGraphemeCanvas(g, Math.max(rowH, 10), bold);
        if (fb) {
          items.push({ kind: 'fallback', canvas: fb, cellW: fb.width });
        } else {
          // Unknown invisible control/whitespace -> clean space width
          const spaceW = (is4x6 ? 4 : 5) * scale;
          items.push({ kind: 'bitmap', ch: ' ', rows: is4x6 ? FONT_4X6[' '] : FONT_5X7[' '], glyphW: is4x6 ? 4 : 5, cellW: spaceW });
        }
      }
    }

    const lineW =
      items.length === 0
        ? 0
        : items.reduce((acc, it) => acc + it.cellW, 0) + Math.max(0, items.length - 1) * charGap;
    return { items, lineW };
  });

  const maxLineW = Math.max(4, ...lineGlyphs.map((l) => l.lineW));
  const padX = Math.max(1, scale);
  const padY = Math.max(1, scale);
  const totalW = maxLineW + padX * 2;
  const totalH = lines.length * rowH + Math.max(0, lines.length - 1) * lineGap + padY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, totalW, totalH);
  ctx.fillStyle = '#000000';

  lineGlyphs.forEach((line, lineIdx) => {
    const y0 = padY + lineIdx * (rowH + lineGap);
    let x = padX;
    if (align === 'center') x = padX + Math.round((maxLineW - line.lineW) / 2);
    else if (align === 'right') x = padX + (maxLineW - line.lineW);

    for (const item of line.items) {
      if (item.kind === 'fallback') {
        const dy = y0 + Math.round((rowH - item.canvas.height) / 2);
        ctx.drawImage(item.canvas, x, dy);
      } else {
        for (let ry = 0; ry < item.rows.length; ry++) {
          const rowStr = item.rows[ry];
          for (let rx = 0; rx < rowStr.length; rx++) {
            if (rowStr[rx] === '#') {
              ctx.fillRect(x + rx * scale, y0 + ry * scale, scale, scale);
              if (thickenX > 0) {
                ctx.fillRect(x + (rx + 1) * scale, y0 + ry * scale, scale, scale);
              }
              if (thickenY > 0) {
                ctx.fillRect(x + rx * scale, y0 + (ry + 1) * scale, scale, scale);
              }
            }
          }
        }
      }
      x += item.cellW + charGap;
    }
  });

  return canvas;
}

/**
 * Renders vector text (Sans, Condensed, Mono, Rounded, Serif) with full Unicode &
 * 1-bit thermal emoji support onto a pure #000000 / #FFFFFF canvas.
 */
export function renderVectorTextCanvas(
  text: string,
  fontFamily: FontFamilyId | undefined,
  fontPx: number,
  bold: boolean,
  align: TextAlignMode
): HTMLCanvasElement | null {
  const raw = (text ?? '').replace(/\r/g, '');
  const lines = raw.split('\n');
  if (lines.every((l) => l.trim().length === 0)) return null;

  const lineH = Math.max(fontPx + 2, Math.round(fontPx * 1.18));
  const weight = bold ? '700' : '400';
  const stack = getVectorFontStack(fontFamily);
  const fontStr = `${weight} ${fontPx}px ${stack}`;

  const mc = document.createElement('canvas').getContext('2d')!;
  mc.font = fontStr;

  type VectorSeg =
    | { kind: 'text'; text: string; width: number }
    | { kind: 'emoji'; canvas: HTMLCanvasElement; width: number };

  const emojiTargetH = Math.max(8, Math.round(fontPx * 1.05));
  const emojiPad = Math.max(1, Math.round(fontPx * 0.08));

  const parsedLines = lines.map((ln) => {
    const graphemes = splitGraphemes(ln);
    const segs: VectorSeg[] = [];
    let textBuf = '';

    const flushText = () => {
      if (!textBuf) return;
      const w = mc.measureText(textBuf).width;
      segs.push({ kind: 'text', text: textBuf, width: w });
      textBuf = '';
    };

    for (const g of graphemes) {
      if (isEmojiGrapheme(g)) {
        flushText();
        const ec = renderThermalGraphemeCanvas(g, emojiTargetH, bold);
        if (ec) {
          segs.push({ kind: 'emoji', canvas: ec, width: ec.width + emojiPad * 2 });
        }
      } else {
        textBuf += g;
      }
    }
    flushText();

    const lineW = segs.reduce((sum, s) => sum + s.width, 0);
    return { segs, lineW };
  });

  const maxLineW = Math.max(4, Math.ceil(Math.max(...parsedLines.map((l) => l.lineW))));
  const padX = 2;
  const padY = 1;
  const w = Math.max(4, maxLineW + padX * 2);
  const h = Math.max(6, lines.length * lineH + padY * 2);

  // 1) Draw all non-emoji text runs onto a transparent canvas for exact alpha-based 1-bit binarization
  const textLayer = document.createElement('canvas');
  textLayer.width = w;
  textLayer.height = h;
  const tctx = textLayer.getContext('2d', { willReadFrequently: true })!;
  tctx.clearRect(0, 0, w, h);
  tctx.fillStyle = '#000000';
  tctx.font = fontStr;
  tctx.textBaseline = 'middle';
  tctx.textAlign = 'left';

  parsedLines.forEach((line, idx) => {
    const ly = padY + idx * lineH + lineH / 2;
    let x = padX;
    if (align === 'center') x = padX + (maxLineW - line.lineW) / 2;
    else if (align === 'right') x = padX + (maxLineW - line.lineW);

    for (const seg of line.segs) {
      if (seg.kind === 'text') {
        tctx.fillText(seg.text, x, ly);
      }
      x += seg.width;
    }
  });

  // Convert textLayer alpha into crisp 1-bit pure black/white (preserves all Unicode & symbols)
  const idata = tctx.getImageData(0, 0, w, h);
  const d = idata.data;
  const alphaCutoff = fontPx <= 12 ? 92 : 112;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    const isInk = a >= alphaCutoff;
    const v = isInk ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  tctx.putImageData(idata, 0, 0);

  // 2) Stamp pre-binarized 1-bit emoji bitmaps cleanly at exact inline positions
  parsedLines.forEach((line, idx) => {
    const y0 = padY + idx * lineH;
    let x = padX;
    if (align === 'center') x = padX + (maxLineW - line.lineW) / 2;
    else if (align === 'right') x = padX + (maxLineW - line.lineW);

    for (const seg of line.segs) {
      if (seg.kind === 'emoji') {
        const dx = Math.round(x + emojiPad);
        const dy = Math.round(y0 + (lineH - seg.canvas.height) / 2);
        tctx.drawImage(seg.canvas, dx, dy);
      }
      x += seg.width;
    }
  });

  return textLayer;
}

export interface TextLineMetrics {
  lineIdx: number;
  startUtf16: number;
  endUtf16: number;
  y0: number;
  y1: number;
  x0: number;
  lineW: number;
  stops: Array<{ utf16: number; x: number }>;
}

export interface TextLayoutMetrics {
  bitmapW: number;
  bitmapH: number;
  lineH: number;
  lines: TextLineMetrics[];
}

/**
 * Computes exact per-grapheme caret stops and line boxes in unscaled object bitmap space,
 * matching renderPixelFontCanvas and renderVectorTextCanvas pixel-for-pixel.
 */
export function measureTextLayoutMetrics(
  text: string,
  fontFamily: FontFamilyId | undefined,
  fontPx: number,
  bold: boolean,
  align: TextAlignMode
): TextLayoutMetrics {
  const raw = (text ?? '').replace(/\r/g, '');
  const rawLines = raw.split('\n');

  if (isPixelBitmapFont(fontFamily)) {
    const fam = fontFamily!;
    const is4x6 = fam === 'pixel_4x6';
    const is6x8 = fam === 'pixel_6x8';
    const is7x9 = fam === 'pixel_7x9';

    const baseH = is4x6 ? 6 : is7x9 ? 9 : is6x8 ? 8 : 7;
    const scale = Math.max(1, Math.min(24, Math.round(fontPx / baseH)));
    const thickenX = is7x9 || (bold && !is4x6) ? 1 : 0;
    const thickenY = is7x9 ? 1 : 0;
    const charGap = (is6x8 || is7x9 ? 2 : 1) * scale;
    const lineGap = Math.max(1, Math.round(scale * (is4x6 ? 1.5 : 2)));
    const rowH = (baseH + thickenY) * scale;

    const parsed = rawLines.map((line) => {
      const graphemes = splitGraphemes(line);
      const cells: Array<{ g: string; w: number }> = [];
      for (const g of graphemes) {
        const m = lookupPixelGlyph(g, fam);
        if (m) {
          cells.push({ g, w: (m.glyphW + (g === ' ' ? 0 : thickenX)) * scale });
        } else {
          const fb = renderThermalGraphemeCanvas(g, Math.max(rowH, 10), bold);
          if (fb) cells.push({ g, w: fb.width });
          else cells.push({ g, w: (is4x6 ? 4 : 5) * scale });
        }
      }
      const lineW =
        cells.length === 0
          ? 0
          : cells.reduce((acc, it) => acc + it.w, 0) + Math.max(0, cells.length - 1) * charGap;
      return { cells, lineW, rawLen: line.length };
    });

    const maxLineW = Math.max(4, ...parsed.map((l) => l.lineW));
    const padX = Math.max(1, scale);
    const padY = Math.max(1, scale);
    const bitmapW = maxLineW + padX * 2;
    const bitmapH = rawLines.length * rowH + Math.max(0, rawLines.length - 1) * lineGap + padY * 2;

    const lines: TextLineMetrics[] = [];
    let offset = 0;
    parsed.forEach((pl, lineIdx) => {
      const y0 = padY + lineIdx * (rowH + lineGap);
      const y1 = y0 + rowH;
      let x0 = padX;
      if (align === 'center') x0 = padX + Math.round((maxLineW - pl.lineW) / 2);
      else if (align === 'right') x0 = padX + (maxLineW - pl.lineW);

      const stops: Array<{ utf16: number; x: number }> = [{ utf16: offset, x: x0 }];
      let cursorX = x0;
      let u = offset;
      pl.cells.forEach((cell, cIdx) => {
        u += cell.g.length;
        cursorX += cell.w + (cIdx < pl.cells.length - 1 ? charGap : 0);
        stops.push({ utf16: u, x: cursorX });
      });

      lines.push({
        lineIdx,
        startUtf16: offset,
        endUtf16: offset + pl.rawLen,
        y0,
        y1,
        x0,
        lineW: pl.lineW,
        stops,
      });
      offset += pl.rawLen + 1; // +1 for '\n'
    });

    return { bitmapW, bitmapH, lineH: rowH, lines };
  }

  // Vector + emoji text layout (identical to renderVectorTextCanvas)
  const lineH = Math.max(fontPx + 2, Math.round(fontPx * 1.18));
  const weight = bold ? '700' : '400';
  const stack = getVectorFontStack(fontFamily);
  const fontStr = `${weight} ${fontPx}px ${stack}`;
  const mc = document.createElement('canvas').getContext('2d')!;
  mc.font = fontStr;
  const emojiTargetH = Math.max(8, Math.round(fontPx * 1.05));
  const emojiPad = Math.max(1, Math.round(fontPx * 0.08));

  const parsed = rawLines.map((ln) => {
    const graphemes = splitGraphemes(ln);
    // Track cumulative width per grapheme boundary using full-prefix measurement for accurate kerning
    const relStops: Array<{ len: number; x: number }> = [];
    let prefixText = '';
    let baseOffset = 0;
    let totalW = 0;

    for (const g of graphemes) {
      if (isEmojiGrapheme(g)) {
        if (prefixText) {
          baseOffset += mc.measureText(prefixText).width;
          prefixText = '';
        }
        const ec = renderThermalGraphemeCanvas(g, emojiTargetH, bold);
        const ew = ec ? ec.width + emojiPad * 2 : 0;
        baseOffset += ew;
        totalW = baseOffset;
        relStops.push({ len: g.length, x: totalW });
      } else {
        prefixText += g;
        totalW = baseOffset + mc.measureText(prefixText).width;
        relStops.push({ len: g.length, x: totalW });
      }
    }
    return { relStops, lineW: totalW, rawLen: ln.length };
  });

  const maxLineW = Math.max(4, Math.ceil(Math.max(...parsed.map((l) => l.lineW))));
  const padX = 2;
  const padY = 1;
  const bitmapW = Math.max(4, maxLineW + padX * 2);
  const bitmapH = Math.max(6, rawLines.length * lineH + padY * 2);

  const lines: TextLineMetrics[] = [];
  let offset = 0;
  parsed.forEach((pl, lineIdx) => {
    const y0 = padY + lineIdx * lineH;
    const y1 = y0 + lineH;
    let x0 = padX;
    if (align === 'center') x0 = padX + (maxLineW - pl.lineW) / 2;
    else if (align === 'right') x0 = padX + (maxLineW - pl.lineW);

    const stops: Array<{ utf16: number; x: number }> = [{ utf16: offset, x: x0 }];
    let u = offset;
    for (const s of pl.relStops) {
      u += s.len;
      stops.push({ utf16: u, x: x0 + s.x });
    }

    lines.push({
      lineIdx,
      startUtf16: offset,
      endUtf16: offset + pl.rawLen,
      y0,
      y1,
      x0,
      lineW: pl.lineW,
      stops,
    });
    offset += pl.rawLen + 1;
  });

  return { bitmapW, bitmapH, lineH, lines };
}

export function getCaretMetricsAt(
  layout: TextLayoutMetrics,
  utf16Index: number
): { x: number; y0: number; y1: number; lineIdx: number } {
  const idx = Math.max(0, utf16Index);
  let line = layout.lines[layout.lines.length - 1];
  for (const ln of layout.lines) {
    if (idx >= ln.startUtf16 && idx <= ln.endUtf16) {
      line = ln;
      break;
    }
  }
  let best = line.stops[0];
  let bestDist = Infinity;
  for (const s of line.stops) {
    const d = Math.abs(s.utf16 - idx);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return { x: best.x, y0: line.y0, y1: line.y1, lineIdx: line.lineIdx };
}

export function getSelectionRectsForRange(
  layout: TextLayoutMetrics,
  selStart: number,
  selEnd: number
): Array<{ x: number; y: number; w: number; h: number }> {
  const a = Math.min(selStart, selEnd);
  const b = Math.max(selStart, selEnd);
  if (a === b) return [];

  const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  for (const ln of layout.lines) {
    const lo = Math.max(a, ln.startUtf16);
    const hi = Math.min(b, ln.endUtf16);
    if (lo > hi) continue;
    if (lo === hi && b > ln.endUtf16 && a <= ln.endUtf16) {
      // Selected trailing newline on empty/end line
      const endStop = ln.stops[ln.stops.length - 1];
      rects.push({ x: endStop.x, y: ln.y0, w: Math.max(4, layout.lineH * 0.3), h: ln.y1 - ln.y0 });
      continue;
    }
    if (lo === hi) continue;

    let xLo = ln.stops[0].x;
    let xHi = ln.stops[ln.stops.length - 1].x;
    let dLo = Infinity;
    let dHi = Infinity;
    for (const s of ln.stops) {
      if (Math.abs(s.utf16 - lo) < dLo) {
        dLo = Math.abs(s.utf16 - lo);
        xLo = s.x;
      }
      if (Math.abs(s.utf16 - hi) < dHi) {
        dHi = Math.abs(s.utf16 - hi);
        xHi = s.x;
      }
    }
    if (xHi > xLo) {
      rects.push({ x: xLo, y: ln.y0, w: xHi - xLo, h: ln.y1 - ln.y0 });
    }
  }
  return rects;
}

export function hitTestTextLayout(
  layout: TextLayoutMetrics,
  localX: number,
  localY: number
): number {
  let targetLine = layout.lines[0];
  let bestYDist = Infinity;
  for (const ln of layout.lines) {
    const midY = (ln.y0 + ln.y1) / 2;
    const d = localY >= ln.y0 && localY <= ln.y1 ? 0 : Math.abs(localY - midY);
    if (d < bestYDist) {
      bestYDist = d;
      targetLine = ln;
    }
  }
  let bestStop = targetLine.stops[0];
  let bestXDist = Infinity;
  for (const s of targetLine.stops) {
    const d = Math.abs(localX - s.x);
    if (d < bestXDist) {
      bestXDist = d;
      bestStop = s;
    }
  }
  return bestStop.utf16;
}

