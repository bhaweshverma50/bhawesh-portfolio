import { CHAPTERS, type LabProject } from '../content';
import { FONT, type DrawFn } from '../ascii/engine';

/* Source drawings. Each plate owns a 2D canvas that the shared glyph shader
   reads: it turns luminance into letters, and the lens shows this source. */

export const PAPER = '#f4f6f9';
export const INK = '#11151c';
export const BLUE = '#1b3fd8';
export const NOW_MONTH = 61;

export const letters = (s: string) =>
  [...new Set([...s.replace(/\s/g, '')])].join('') + [...new Set([...s.replace(/\s/g, '').toUpperCase()])].join('');
export const NAME_RAMP = letters('BHAWESHVERMA');
export const WAVE_RAMP = '.,-~_^=*';

export function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, maxW: number) {
  ctx.font = `${weight} 100px ${FONT}`;
  const mw = ctx.measureText(text).width || 1;
  return (100 * maxW) / mw;
}

function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
}

export interface HeroState {
  energy: number;
  x: number;
  px: number;
  py: number;
}

/* The name, built from its own letters, over a speech waveform. */
export function makeHeroDraw(state: HeroState, reduced: boolean, name: string[]): DrawFn {
  return (ctx, w, h, t, plate) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    const stacked = w / plate.dpr < 760;
    const lines = stacked ? name : [name.join(' ')];
    const longest = lines.reduce((a, b) => (b.length > a.length ? b : a));
    const band = h * 0.7;
    let size = fitText(ctx, longest, 700, w * (stacked ? 0.86 : 0.97));
    const capH = 0.72;
    const gap = 0.18;
    const rows = lines.length;
    const nat = (rows * capH + (rows - 1) * gap) * size;
    if (nat > band * 0.94) size *= (band * 0.94) / nat;
    const sy = Math.max(1, Math.min(2.6, (band * 0.94) / ((rows * capH + (rows - 1) * gap) * size)));
    const lineH = size * capH * sy + size * 0.18 * sy;
    const blockH = rows * size * capH * sy + (rows - 1) * size * 0.18 * sy;
    const top = (band - blockH) / 2;
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = size * 0.035;
    ctx.textBaseline = 'alphabetic';
    lines.forEach((ln, k) => {
      ctx.save();
      ctx.translate(w * (stacked ? 0.07 : 0.008), top + k * lineH + size * capH * sy);
      ctx.scale(1, sy);
      ctx.font = `700 ${size}px ${FONT}`;
      ctx.fillText(ln, 0, 0);
      ctx.strokeText(ln, 0, 0);
      ctx.restore();
    });

    // speech waveform on the cell pitch; it moves only while scroll or pointer feed it energy
    const dt = reduced ? 0 : plate.dt;
    state.energy *= Math.exp(-dt * 2.4);
    if (state.energy < 0.02) {
      state.energy = 0;
      plate.o.animated = false;
    }
    const e = reduced ? 0 : Math.min(1, state.energy);
    const tt = reduced ? 1.3 : t;
    const pitchPx = plate.cellPx * (stacked ? 2 : 1);
    const n = Math.floor(w / pitchPx);
    const cy = h * 0.855;
    const maxH = h * (stacked ? 0.15 : 0.13);
    ctx.fillStyle = BLUE;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const base = 0.5 + 0.5 * Math.sin(x * 7.3 + tt * 0.9) * Math.sin(x * 3.1 - tt * 0.5);
      const jit = vnoise(i * 0.55 + tt * (1.5 + e * 9));
      const near = Math.exp(-Math.pow((x - state.x) * 3.2, 2));
      const amp = 0.145 * (stacked ? 1.8 : 1) * (0.35 + base) + e * (0.25 + 0.75 * jit) * (0.35 + 0.65 * near);
      const bh = Math.max(pitchPx * 0.7, Math.min(1, amp) * maxH * 2);
      ctx.fillRect(i * pitchPx + pitchPx * 0.2, cy - bh / 2, pitchPx * 0.6, bh);
    }
  };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/* A project with no recording: its typeset name and fact (or its line). */
export function makeTypesetDraw(p: LabProject): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = 'alphabetic';
    const nameSize = Math.min(fitText(ctx, p.name, 700, w * 0.88), h * 0.26);
    ctx.font = `700 ${nameSize}px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = nameSize * 0.03;
    const x0 = w * 0.06;
    ctx.fillText(p.name, x0, h * 0.34);
    ctx.strokeText(p.name, x0, h * 0.34);
    if (p.fact) {
      const fs = Math.min(fitText(ctx, p.fact[0], 700, w * 0.88), h * 0.24);
      ctx.font = `700 ${fs}px ${FONT}`;
      ctx.fillStyle = BLUE;
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = fs * 0.03;
      ctx.fillText(p.fact[0], x0, h * 0.64);
      ctx.strokeText(p.fact[0], x0, h * 0.64);
      const ss = Math.max(11, h * 0.052);
      ctx.font = `500 ${ss}px ${FONT}`;
      ctx.fillStyle = INK;
      wrap(ctx, p.fact[1], w * 0.88).forEach((ln, i) => ctx.fillText(ln, x0, h * 0.78 + i * ss * 1.35));
    } else {
      const ss = Math.max(12, h * 0.056);
      ctx.font = `500 ${ss}px ${FONT}`;
      ctx.fillStyle = INK;
      wrap(ctx, p.line, w * 0.88).forEach((ln, i) => ctx.fillText(ln, x0, h * 0.5 + i * ss * 1.4));
    }
  };
}

/* The three jobs on one time axis, wide. */
export function makeTimelineDraw(): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    const m = w * 0.03;
    const span = w - m * 2;
    const rowH = (h * 0.86) / CHAPTERS.length;
    const fs = Math.min(rowH * 0.62, fitText(ctx, 'USEReady', 700, span * 0.34));
    ctx.textBaseline = 'alphabetic';
    CHAPTERS.forEach((c, k) => {
      const y = k * rowH + rowH * 0.04;
      const x0 = m + (c.start / NOW_MONTH) * span;
      const x1 = m + ((c.end ?? NOW_MONTH) / NOW_MONTH) * span;
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      ctx.lineWidth = fs * 0.03;
      ctx.font = `700 ${fs}px ${FONT}`;
      const tw = ctx.measureText(c.where).width;
      const tx = Math.min(x0, w - m - tw);
      ctx.fillText(c.where, tx, y + fs);
      ctx.strokeText(c.where, tx, y + fs);
      ctx.fillStyle = BLUE;
      ctx.fillRect(x0, y + fs * 1.12, Math.max(x1 - x0, 4), rowH * 0.2);
    });
    ctx.fillStyle = INK;
    ctx.fillRect(m, h * 0.88, span, Math.max(3, h * 0.014));
    const ls = Math.min(h * 0.1, 44);
    ctx.font = `700 ${ls}px ${FONT}`;
    ctx.fillText('2021', m, h * 0.99);
    const nw = ctx.measureText('now').width;
    ctx.fillText('now', w - m - nw, h * 0.99);
  };
}

/* A project with a recording: the real media, cover-fitted. Levels follow
   how bright the source is, so dark app windows still resolve. */
export function makeMediaDraw(p: LabProject, getImg: () => HTMLImageElement | null, style: { invert: boolean; levels: [number, number, number] }): DrawFn {
  let measured = false;
  const typeset = makeTypesetDraw(p);
  return (ctx, w, h, t, plate) => {
    const img = getImg();
    if (!img || !img.complete || !img.naturalWidth) {
      typeset(ctx, w, h, t, plate);
      return;
    }
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    if (!measured) {
      measured = true;
      const m = document.createElement('canvas');
      m.width = m.height = 12;
      const mc = m.getContext('2d')!;
      mc.drawImage(img, 0, 0, 12, 12);
      const d = mc.getImageData(0, 0, 12, 12).data;
      const ls: number[] = [];
      let l = 0;
      for (let k = 0; k < d.length; k += 4) {
        const v = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
        ls.push(v);
        l += v;
      }
      style.invert = l / 144 < 0.45;
      const dk = ls.map((v) => (style.invert ? v : 1 - v)).sort((a, b) => a - b);
      const lo = dk[Math.floor(dk.length * 0.08)];
      const hi = Math.max(lo + 0.15, dk[Math.floor(dk.length * 0.97)]);
      style.levels = [lo, hi, 0.75];
    }
  };
}
