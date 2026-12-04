/* Typesetting for the canvas: justified lockups whose lines share one height
   (each line picks a width from the variable axis, then closes the last few
   percent with a horizontal scale), turned into signed distance fields so the
   camera can fly into a stroke without the edge ever going soft. */

export const FACE = 'Archivo';
const STRETCH = [
  ['extra-condensed', 62.5],
  ['condensed', 75],
  ['semi-condensed', 87.5],
  ['normal', 100],
  ['semi-expanded', 112.5],
  ['expanded', 125],
] as const;

type Ctx = CanvasRenderingContext2D;

/* Canvas text only reaches the width axis through `fontStretch`, which Safari
   does not have. For it, index.html declares the same font file again under one
   family name per width (each pinned with a single font-stretch value), so the
   width can be chosen by family instead. Safari also reports the advance box
   where the ink box is asked for, so there the ink is measured from pixels. */
const NATIVE = typeof CanvasRenderingContext2D !== 'undefined' && 'fontStretch' in CanvasRenderingContext2D.prototype;
const ALIAS: Record<string, string> = {
  'extra-condensed': 'Archivo W62',
  condensed: 'Archivo W75',
  'semi-condensed': 'Archivo W87',
  normal: FACE,
  'semi-expanded': 'Archivo W112',
  expanded: 'Archivo W125',
};
/** every family the canvas may ask for; all must be loaded before any type is set */
export const FACES: string[] = NATIVE ? [FACE] : [...new Set(Object.values(ALIAS))];

function setFont(ctx: Ctx, px: number, weight: number, stretch: string) {
  if (NATIVE) {
    ctx.font = `${weight} ${px}px "${FACE}", "Arial Black", sans-serif`;
    ctx.fontStretch = stretch as CanvasFontStretch;
  } else ctx.font = `${weight} ${px}px "${ALIAS[stretch] ?? FACE}", "Arial Black", sans-serif`;
}

interface Row { text: string; stretch: string; sx: number; left: number }
export interface Lockup { rows: Row[]; F: number; cap: number; gap: number; w: number; h: number; weight: number; sy: number }

const inkCache = new Map<string, { w: number; left: number }>();
let scratch: Ctx | null = null;
/** Ink width and how far the ink starts left of the origin, for the font currently set on `ctx`. */
function inkWidth(ctx: Ctx, text: string) {
  const m = ctx.measureText(text);
  if (NATIVE) return { w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, left: m.actualBoundingBoxLeft };
  const key = `${ctx.font}|${text}`;
  const hit = inkCache.get(key);
  if (hit) return hit;
  const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? '100');
  const pad = Math.ceil(px * 0.3);
  const W = Math.ceil(m.width + pad * 2);
  const H = Math.ceil(px * 1.5);
  scratch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true }) as Ctx;
  scratch.canvas.width = W;
  scratch.canvas.height = H;
  scratch.font = ctx.font;
  scratch.textBaseline = 'alphabetic';
  scratch.fillText(text, pad, Math.round(px * 1.1));
  const d = scratch.getImageData(0, 0, W, H).data;
  let l = W, r = -1;
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y += 2) {
      if (d[(y * W + x) * 4 + 3] > 24) {
        if (x < l) l = x;
        r = x;
        break;
      }
    }
  }
  const out = r < 0 ? { w: m.width, left: 0 } : { w: r - l + 1, left: pad - l };
  inkCache.set(key, out);
  return out;
}

/** Lay lines out to one width `w`. Returns sizes in the same unit as `w`. */
export function layoutLockup(lines: string[], w: number, opts: { weight?: number; gap?: number; sy?: number; maxRatio?: number } = {}): Lockup {
  const weight = opts.weight ?? 900;
  const ctx = document.createElement('canvas').getContext('2d') as Ctx;
  const REF = 200;
  // natural ink width of every line at every width step, at the reference size
  const table = lines.map((text) =>
    STRETCH.map(([name]) => {
      setFont(ctx, REF, weight, name);
      return { name, ...inkWidth(ctx, text) };
    }),
  );
  setFont(ctx, REF, weight, 'normal');
  const capRef = ctx.measureText('H').actualBoundingBoxAscent;
  const sy = opts.sy ?? 1;
  const gapK = opts.gap ?? 0.13;
  const n = lines.length;
  const cands: { F: number; cost: number; pick: number[]; fits: boolean }[] = [];
  for (let F = w / 9; F <= w / 1.2; F *= 1.012) {
    const k = F / REF;
    const hgt = capRef * k * sy * (n + (n - 1) * gapK);
    let cost = 0;
    const pick = table.map((row) => {
      let bi = 0;
      let bc = Infinity;
      row.forEach((c, i) => {
        const e = Math.abs(Math.log(w / (c.w * k)));
        if (e < bc) { bc = e; bi = i; }
      });
      cost = Math.max(cost, bc);
      return bi;
    });
    cands.push({ F, cost, pick, fits: !opts.maxRatio || hgt <= opts.maxRatio * w });
  }
  // among the sizes that justify cleanly: the tallest that fits the height, else the flattest
  const tol = Math.max(Math.min(...cands.map((c) => c.cost)) + 0.012, 0.035);
  const clean = cands.filter((c) => c.cost <= tol);
  const best = clean.filter((c) => c.fits).pop() ?? clean[0];
  const k = best.F / REF;
  const cap = capRef * k;
  const gap = cap * sy * gapK;
  const rows = lines.map((text, i) => {
    const c = table[i][best.pick[i]];
    return { text, stretch: c.name, sx: w / (c.w * k), left: c.left * k };
  });
  return { rows, F: best.F, cap, gap, w, h: rows.length * cap * sy + (rows.length - 1) * gap, weight, sy };
}

/** The left ink edge of every letter in one line of a lockup, in the lockup's own units. */
export function letterEdges(L: Lockup, row: number): number[] {
  const ctx = document.createElement('canvas').getContext('2d') as Ctx;
  const r = L.rows[row];
  setFont(ctx, L.F, L.weight, r.stretch);
  const out: number[] = [];
  for (let i = 0; i < r.text.length; i++) {
    if (r.text[i] === ' ') continue;
    const before = ctx.measureText(r.text.slice(0, i)).width;
    out.push((r.left + before - inkWidth(ctx, r.text[i]).left) * r.sx);
  }
  return out;
}

/** Draw a lockup with its top-left ink corner at (x, y), in the current transform.
    The face stays at its layout size and the transform does the scaling, so the
    same call sets the type crisply at any magnification. */
export function drawLockup(ctx: CanvasRenderingContext2D, L: Lockup, x: number, y: number) {
  const c = ctx as Ctx;
  c.textBaseline = 'alphabetic';
  L.rows.forEach((r, i) => {
    setFont(c, L.F, L.weight, r.stretch);
    c.save();
    c.translate(x + r.left * r.sx, y + (i + 1) * L.cap * L.sy + i * L.gap);
    c.scale(r.sx, L.sy);
    c.fillText(r.text, 0, 0);
    c.restore();
  });
}

/* ---------- distance fields ---------- */

const INF = 1e20;

function edt1d(grid: Float32Array, offset: number, stride: number, n: number, f: Float32Array, v: Uint16Array, z: Float32Array) {
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  f[0] = grid[offset];
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    f[q] = grid[offset + q * stride];
    const q2 = q * q;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    const qr = q - r;
    grid[offset + q * stride] = f[r] + qr * qr;
  }
}

function edt(grid: Float32Array, w: number, h: number) {
  const n = Math.max(w, h);
  const f = new Float32Array(n);
  const v = new Uint16Array(n);
  const z = new Float32Array(n + 1);
  for (let x = 0; x < w; x++) edt1d(grid, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) edt1d(grid, y * w, 1, w, f, v, z);
}

export interface Field {
  data: Uint8Array;
  w: number;
  h: number;
  /** deepest interior point: x, y in texels and its inscribed radius in texels */
  deep: { x: number; y: number; r: number };
}

/** Signed distance field of whatever is drawn opaque on the canvas. 0.5 is the edge. */
export function fieldFromCanvas(cv: HTMLCanvasElement, radius: number, bias: (nx: number, ny: number) => number): Field {
  const w = cv.width;
  const h = cv.height;
  const img = cv.getContext('2d')!.getImageData(0, 0, w, h).data;
  const outer = new Float32Array(w * h);
  const inner = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = img[i * 4 + 3] / 255;
    if (a >= 1) { outer[i] = 0; inner[i] = INF; }
    else if (a <= 0) { outer[i] = INF; inner[i] = 0; }
    else {
      const d = 0.5 - a;
      outer[i] = d > 0 ? d * d : 0;
      inner[i] = d < 0 ? d * d : 0;
    }
  }
  edt(outer, w, h);
  edt(inner, w, h);
  const data = new Uint8Array(w * h);
  let bx = 0, by = 0, br = 0, bs = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const din = Math.sqrt(inner[i]);
      const d = Math.sqrt(outer[i]) - din;
      data[i] = Math.max(0, Math.min(255, Math.round(255 * (0.5 - d / (2 * radius)))));
      if (din > 2) {
        const s = din * bias(x / w, y / h);
        if (s > bs) { bs = s; bx = x; by = y; br = din; }
      }
    }
  }
  return { data, w, h, deep: { x: bx, y: by, r: br } };
}

/** Everything needed to set a piece of lettering again at any scale. */
export interface Lettering extends Field {
  L: Lockup;
  pad: number;
  /** h / w of the field */
  aspect: number;
}

/** A repeating tile of justified lines, as a field. `pad` keeps neighbours apart. */
export function tileField(lines: string[], size: number, weight = 900): Lettering {
  const pad = Math.round(size * 0.07);
  const inner = size - pad * 2;
  const L = layoutLockup(lines, inner, { weight, gap: 0.2 });
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = Math.ceil(L.h + pad * 2);
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#000';
  drawLockup(ctx, L, pad, pad);
  const f = fieldFromCanvas(cv, Math.max(6, size / 64), (nx, ny) => 1 - 1.1 * Math.hypot(nx - 0.5, ny - 0.5));
  return { ...f, aspect: cv.height / cv.width, L, pad };
}

/* ---------- glyph atlas for the picture plates ---------- */

export const ATLAS_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const ATLAS_COLS = 6;
export const ATLAS_ROWS = 6;

export interface Atlas { canvas: HTMLCanvasElement; density: number[] }

export function buildAtlas(cell = 72): Atlas {
  const cv = document.createElement('canvas');
  cv.width = ATLAS_COLS * cell;
  cv.height = ATLAS_ROWS * cell;
  const ctx = cv.getContext('2d', { willReadFrequently: true }) as Ctx;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  setFont(ctx, cell * 0.86, 800, 'semi-condensed');
  const capH = ctx.measureText('H').actualBoundingBoxAscent;
  const density: number[] = [];
  [...ATLAS_CHARS].forEach((ch, i) => {
    const cx = (i % ATLAS_COLS) * cell;
    const cy = Math.floor(i / ATLAS_COLS) * cell;
    const m = ctx.measureText(ch);
    const wInk = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const sx = Math.min(1, (cell * 0.8) / wInk);
    ctx.save();
    ctx.translate(cx + cell / 2, cy + cell / 2 + capH / 2);
    ctx.scale(sx, 1);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    const px = ctx.getImageData(cx, cy, cell, cell).data;
    let sum = 0;
    for (let k = 3; k < px.length; k += 4) sum += px[k];
    density.push(sum / (cell * cell * 255));
  });
  return { canvas: cv, density };
}

/** The letters of a name, lightest first, as atlas indices: the ramp a picture is printed with. */
export function rampFor(name: string, atlas: Atlas, max = 8): number[] {
  const seen = new Set<number>();
  for (const ch of name.toUpperCase()) {
    const i = ATLAS_CHARS.indexOf(ch);
    if (i >= 0) seen.add(i);
  }
  const ids = [...seen].sort((a, b) => atlas.density[a] - atlas.density[b]);
  if (ids.length <= max) return ids;
  // keep the spread from lightest to heaviest
  return Array.from({ length: max }, (_, k) => ids[Math.round((k * (ids.length - 1)) / (max - 1))]);
}
