/* Everything that moves. One loop, woken by scroll, pointer or a running
   transition and asleep otherwise, drives three kinds of scene through the
   single GL context in gl.ts:
   - flight: the camera that goes into the name, and comes back out at the close
   - plate: a project picture resolving out of the letters of its own name
   - type in the DOM: names that settle from their own letters, words that widen in focus */

import { Engine, hex, type FlightFrame, type RGB } from './gl';
import { ATLAS_CHARS, FACES, buildAtlas, drawLockup, fieldFromCanvas, layoutLockup, letterEdges, rampFor, tileField, type Atlas, type Lettering } from './type';
import type { Shot } from './media';
import { dropVeil, veil, veilCanvas } from './veil';

/** one picture frame on the page */
export interface PlateSpec { name: string; ink: string; shots: Shot[]; aspect: number; /** resolve once, then stay a plain picture */ once?: boolean }
export interface StageOpts {
  narrow: boolean;
  colors: { bone: string; ink: string; ultra: string; verm: string };
  plates: PlateSpec[];
  /** only the home page has the flights */
  words?: { name: string[]; inside: string[]; deeper: string[]; close: string[]; mail: string[] };
  email: string;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);

interface Scene {
  pin: HTMLElement;
  stick: HTMLElement;
  inner: HTMLElement;
  area: HTMLElement;
  copy: HTMLElement;
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  lines: string[];
  ids: number[];
  w: number;
  h: number;
  name: WebGLTexture | null;
  /** the lockup itself, kept so close-ups can be set again at any zoom */
  src: Lettering | null;
  /** css px per texel of the lockup's field */
  k: number;
  build: number;
  rect: [number, number, number, number];
  T: [number, number];
  r0: number;
  s1: number;
  s2: number;
  zA: number;
  zB: number;
  zEnd: number;
  sig: string;
  seen: boolean;
}

export function mountStage(root: HTMLElement, o: StageOpts): () => void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = o.narrow || matchMedia('(pointer: coarse)').matches;
  const q = <T extends HTMLElement>(s: string, from: ParentNode = root) => from.querySelector<T>(s)!;
  const qa = <T extends HTMLElement>(s: string, from: ParentNode = root) => Array.from(from.querySelectorAll<T>(s));
  const off: Array<() => void> = [];
  const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, ev: K | string, fn: (e: never) => void, opt?: AddEventListenerOptions | boolean) => {
    t.addEventListener(ev, fn as EventListener, opt);
    off.push(() => t.removeEventListener(ev, fn as EventListener, opt));
  };
  let dead = false;

  const C = {
    bone: hex(o.colors.bone),
    ink: hex(o.colors.ink),
    ultra: hex(o.colors.ultra),
    verm: hex(o.colors.verm),
  };

  let engine: Engine | null = null;
  try {
    engine = new Engine();
  } catch {
    root.classList.add('no-gl');
  }

  /* ---------- the loop: runs only while something is changing ---------- */
  let raf = 0;
  let last = 0;
  let settle = 0;
  let scrolled = true;
  const kick = () => {
    clearTimeout(settle);
    if (!raf && !dead && !document.hidden) raf = requestAnimationFrame(tick);
  };
  function tick(now: number) {
    raf = 0;
    if (dead) return;
    // phones draw at 30 fps while something animates
    if (phone && now - last < 31) return void kick();
    const dt = Math.min(64, now - last || 16);
    last = now;
    if (update(now, dt)) kick();
    else settle = window.setTimeout(still, 150);
  }

  /* ---------- flight scenes ---------- */
  const area = () => innerWidth * innerHeight;
  const dprLive = () => (phone ? 1 : Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(3.4e6 / area())));
  const dprStill = () => Math.min(devicePixelRatio || 1, 2, Math.sqrt(6.2e6 / area()));

  let atlas: Atlas | null = null;
  type Tile = Lettering & { tex: WebGLTexture };
  let t1: Tile | null = null;
  let t2: Tile | null = null;
  let tm: Tile | null = null;
  let ready = false;

  const idsFor = (lines: string[]) => {
    const u = [...new Set(lines.join('').replace(/[^A-Z0-9]/g, ''))].map((ch) => ATLAS_CHARS.indexOf(ch)).filter((i) => i >= 0);
    return Array.from({ length: 9 }, (_, i) => u[i % u.length] ?? 0);
  };

  const mkScene = (sel: string, lines: string[]): Scene | null => {
    const pin = root.querySelector<HTMLElement>(sel);
    if (!pin) return null;
    const cv = q<HTMLCanvasElement>('canvas.f-sky', pin);
    return {
      pin,
      stick: q('.f-stick', pin),
      inner: q('.f-pin-in', pin),
      area: q('[data-area]', pin),
      copy: q('.f-pin-copy', pin),
      cv,
      ctx: cv.getContext('2d')!,
      lines,
      ids: idsFor(lines),
      w: 0, h: 0, name: null, src: null, k: 1, build: 0, rect: [0, 0, 1, 1], T: [0, 0], r0: 1, s1: 1, s2: 1, zA: 1, zB: 1, zEnd: 1, sig: '', seen: false,
    };
  };
  const hero = o.words ? mkScene('.f-hero', o.words.name) : null;
  const close = o.words ? mkScene('.f-close', o.words.close) : null;

  function buildScene(sc: Scene, inner1: Lettering, inner2: Lettering | null) {
    if (!engine) return;
    const w = sc.stick.clientWidth;
    const h = sc.stick.clientHeight;
    sc.w = w;
    sc.h = h;
    const cs = getComputedStyle(sc.inner);
    const padL = parseFloat(cs.paddingLeft);
    const padR = parseFloat(cs.paddingRight);
    const padT = parseFloat(cs.paddingTop);
    const padB = parseFloat(cs.paddingBottom);
    const availW = w - padL - padR;
    const gap = o.narrow ? 22 : 36;
    // the copy's own height, not the height it may be stretched to
    sc.copy.style.flex = '0 0 auto';
    const copyH = sc.copy.offsetHeight;
    sc.copy.style.flex = '';
    const availH = Math.max(110, h - padT - padB - copyH - gap);
    const TEX = phone ? 1024 : 2048;
    const pad = Math.round(TEX * 0.035);
    const innerW = TEX - pad * 2;
    const ratio = availH / availW;
    let L = layoutLockup(sc.lines, innerW, { maxRatio: ratio, gap: 0.12 });
    if (o.narrow) {
      // phones are tall: let the lines stand up a little to use the height
      const sy = clamp(ratio / (L.h / L.w), 1, 2.5);
      if (sy > 1.03) L = layoutLockup(sc.lines, innerW, { maxRatio: ratio, gap: 0.12, sy });
    }
    const cv = document.createElement('canvas');
    cv.width = TEX;
    cv.height = Math.ceil(L.h + pad * 2);
    const c2 = cv.getContext('2d', { willReadFrequently: true })!;
    c2.fillStyle = '#000';
    drawLockup(c2, L, pad, pad);
    const field = fieldFromCanvas(cv, TEX / 100, (nx, ny) => 1 - 0.8 * Math.abs(nx - 0.5) - 0.3 * Math.abs(ny - 0.5));
    const dispW = Math.min(availW, (availH * L.w) / L.h);
    const k = dispW / innerW;
    sc.area.style.height = `${Math.round(L.h * k)}px`;
    // The copy under the lockup hangs from it: same width, and its second column
    // starts under a letter (the edge in the last line nearest the middle).
    const edges = letterEdges(L, L.rows.length - 1).map((x) => x * k);
    const edge = edges.reduce((best, x) => (Math.abs(x - dispW * 0.56) < Math.abs(best - dispW * 0.56) ? x : best), edges[0] ?? dispW / 2);
    sc.stick.style.setProperty('--name-w', `${dispW.toFixed(1)}px`);
    sc.stick.style.setProperty('--edge', `${edge.toFixed(1)}px`);
    const ax = padL;
    const ay = sc.area.offsetTop;
    sc.rect = [ax - pad * k, ay - pad * k, TEX * k, cv.height * k];
    sc.T = [sc.rect[0] + field.deep.x * k, sc.rect[1] + field.deep.y * k];
    sc.r0 = Math.max(4, field.deep.r * k);
    engine.free(sc.name);
    sc.name = engine.fieldTexture(field, false);
    sc.src = { ...field, L, pad, aspect: cv.height / cv.width };
    sc.k = k;
    sc.build++;
    // each level's tile is as wide as the stroke it lives in
    sc.s1 = Math.max(14, sc.r0 * 2 * 0.9);
    const r1 = inner1.deep.r / inner1.w;
    sc.s2 = sc.s1 * r1 * 2 * 0.9;
    sc.zA = Math.min(w * 0.7, (h * 0.84) / inner1.aspect) / sc.s1;
    if (inner2) {
      const r2 = inner2.deep.r / inner2.w;
      sc.zB = Math.min(w * 0.74, (h * 0.78) / inner2.aspect) / sc.s2;
      sc.zEnd = (Math.hypot(w, h) * 0.56) / (r2 * sc.s2);
    } else {
      sc.zEnd = ((Math.hypot(w, h) * 0.56) / sc.r0) * 1.15;
    }
    sc.sig = '';
  }

  /* Close-ups. A distance field is only good while a texel stays smaller than a
     pixel. Past that, the level is set again in real type for the part of it on
     screen, at the size it is seen, and reused until the camera has moved about
     an octave. So an edge is always drawn from the outline, never from a
     stretched texture, and nothing is re-set on frames where the zoom holds. */
  interface Det { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; key: string; bx: number; by: number; bw: number; bh: number; res: number }
  const dets: Det[] = [0, 1, 2].map(() => {
    const cv = document.createElement('canvas');
    return { cv, ctx: cv.getContext('2d')!, key: '', bx: 0, by: 0, bw: 1, bh: 1, res: 1 };
  });
  const NONE = [0, 0, 0, 0];
  let resets = 0;
  /** `g` is source texels per device pixel; `box` the visible part of camera space; `far` the farthest corner from the pivot */
  function closeUp(i: number, key: string, src: Lettering, repeat: boolean, g: number, box: number[], far: number): { use: number; m: number[] } {
    const mag = 1 / g;
    if (src.deep.r * mag >= far) return { use: 2, m: NONE };
    if (mag <= 0.9) return { use: 0, m: NONE };
    const X = src.deep.x;
    const Y = src.deep.y;
    const x0 = X + box[0] * g, y0 = Y + box[1] * g, x1 = X + box[2] * g, y1 = Y + box[3] * g;
    const D = dets[i];
    const texel = 1 / (g * D.res);
    const ok = D.key === key && x0 >= D.bx && y0 >= D.by && x1 <= D.bx + D.bw && y1 <= D.by + D.bh && texel < 2.05 && texel > 0.42;
    if (!ok) {
      const grow = 1.26;
      const res = 1 / (g * 1.04);
      const W = Math.ceil((x1 - x0) * grow * res);
      const H = Math.ceil((y1 - y0) * grow * res);
      const bw = W / res;
      const bh = H / res;
      const bx = (x0 + x1) / 2 - bw / 2;
      const by = (y0 + y1) / 2 - bh / 2;
      const cols = repeat ? [Math.floor(bx / src.w), Math.floor((bx + bw) / src.w)] : [0, 0];
      const rows = repeat ? [Math.floor(by / src.h), Math.floor((by + bh) / src.h)] : [0, 0];
      if ((cols[1] - cols[0] + 1) * (rows[1] - rows[0] + 1) > 36) return { use: 0, m: NONE };
      if (D.cv.width !== W || D.cv.height !== H) {
        D.cv.width = W;
        D.cv.height = H;
      }
      const c = D.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
      c.setTransform(res, 0, 0, res, -bx * res, -by * res);
      c.fillStyle = '#fff';
      for (let r = rows[0]; r <= rows[1]; r++) for (let q2 = cols[0]; q2 <= cols[1]; q2++) drawLockup(c, src.L, src.pad + q2 * src.w, src.pad + r * src.h);
      engine!.setDetail(i, D.cv);
      Object.assign(D, { key, bx, by, bw, bh, res });
      resets++;
      if (import.meta.env.DEV) (window as unknown as { __fable?: unknown }).__fable = { resets, last: [W, H] };
    }
    return { use: 1, m: [g / D.bw, g / D.bh, (X - D.bx) / D.bw, (Y - D.by) / D.bh] };
  }
  /** the visible rectangle in camera space (device px about the pivot, rotated), and its farthest corner */
  function seen(sc: Scene, S: [number, number], rot: number, dpr: number) {
    const c = Math.cos(rot), sn = Math.sin(rot);
    const W = sc.w * dpr, H = sc.h * dpr;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, far = 0;
    for (const [px, py] of [[0, 0], [W, 0], [0, H], [W, H]]) {
      const dx = px - S[0], dy = py - S[1];
      const rx = dx * c - dy * sn, ry = dx * sn + dy * c;
      x0 = Math.min(x0, rx); x1 = Math.max(x1, rx); y0 = Math.min(y0, ry); y1 = Math.max(y1, ry);
      far = Math.max(far, Math.hypot(dx, dy));
    }
    return { box: [x0 - 2, y0 - 2, x1 + 2, y1 + 2], far: far * 1.03 + 2 };
  }

  /* pointer over the name: a patch of light that shows the small words inside the letters */
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0, fade: 0 };
  let intro = reduced ? 1 : 0;
  let introT0 = 0;

  function heroFrame(sc: Scene, p: number, dpr: number): FlightFrame {
    const A = Math.log2(sc.zA);
    const B = Math.log2(sc.zB);
    const E = Math.log2(sc.zEnd);
    // three legs, each easing into a held view: inside the name, inside a word, inside a year
    // A straight push in: scale only, no roll, each leg easing at its two ends.
    // The first two legs are done before the path section starts sliding up over
    // the pin (heroEnd); the last one keeps going above it until it is covered.
    const kA = 0.44 * heroEnd;
    const kB = 0.92 * heroEnd;
    const rot = 0;
    let lz: number;
    if (p < kA) {
      const t = p / kA;
      lz = A * (0.22 * t + 0.78 * smooth(t));
    } else if (p < kB) {
      const t = (p - kA) / (kB - kA);
      lz = A + (B - A) * (0.42 * t + 0.58 * smooth(t));
    } else {
      const t = clamp((p - kB) / (1 - kB));
      lz = B + (E - B) * (0.4 * t + 0.6 * t * t);
    }
    const z = Math.pow(2, lz);
    // one drift, from where the target sits in the name to the middle of the screen
    const pan = smooth(clamp(p / kA));
    const S: [number, number] = [mix(sc.T[0], sc.w / 2, pan) * dpr, mix(sc.T[1], sc.h * 0.48, pan) * dpr];
    const a1 = t1!.aspect;
    const a2 = t2!.aspect;
    const p1 = z * sc.s1 * dpr;
    const p2 = z * sc.s2 * dpr;
    const base = 0.11;
    const near = 1 - smooth(clamp(p / 0.08));
    const v = seen(sc, S, rot, dpr);
    const key = `hero${sc.build}`;
    const d0 = closeUp(0, key, sc.src!, false, 1 / (z * sc.k * dpr), v.box, v.far);
    const d1 = closeUp(1, key, t1!, true, t1!.w / p1, v.box, v.far);
    const d2 = closeUp(2, key, t2!, true, t2!.w / p2, v.box, v.far);
    return {
      use: [d0.use, d1.use, d2.use], m: [d0.m, d1.m, d2.m],
      name: sc.name!, t1: t1!.tex, t2: t2!.tex,
      rect: [sc.rect[0] * dpr, sc.rect[1] * dpr, sc.rect[2] * dpr, sc.rect[3] * dpr],
      T: [sc.T[0] * dpr, sc.T[1] * dpr],
      S, rot, z,
      l1: [1 / p1, 1 / (p1 * a1), t1!.deep.x / t1!.w, t1!.deep.y / t1!.h],
      l2: [1 / p2, 1 / (p2 * a2), t2!.deep.x / t2!.w, t2!.deep.y / t2!.h],
      v1: base + (1 - base) * smooth(clamp(lz / 1.5)),
      v2: smooth(clamp((z * sc.s2 - 14) / 60)),
      flood: smooth(clamp((p - 0.93) / 0.07)),
      intro,
      cell: 54 * Math.pow(3 / 54, Math.pow(intro, 0.8)) * dpr,
      ptr: [ptr.x * dpr, ptr.y * dpr, ptr.a * 0.83 * near],
      ptrR: (phone ? 130 : 230) * dpr,
      ids: sc.ids,
      c0: C.ultra, c1: C.bone, c2: C.verm, c3: C.ink, cf: C.ink,
    };
  }

  function closeFrame(sc: Scene, p: number, dpr: number): FlightFrame {
    const E = Math.log2(sc.zEnd);
    const t = clamp(p / 0.9);
    const lz = E * (1 - (0.4 * t + 0.6 * smooth(t)));
    const z = Math.pow(2, lz);
    const pan = smooth(clamp((p - 0.1) / 0.86));
    const S: [number, number] = [mix(sc.w / 2, sc.T[0], pan) * dpr, mix(sc.h * 0.5, sc.T[1], pan) * dpr];
    const p1 = z * sc.s1 * dpr;
    const base = 0.11;
    const rot = 0;
    const v = seen(sc, S, rot, dpr);
    const key = `close${sc.build}`;
    const d0 = closeUp(0, key, sc.src!, false, 1 / (z * sc.k * dpr), v.box, v.far);
    const d1 = closeUp(1, key, tm!, true, tm!.w / p1, v.box, v.far);
    return {
      use: [d0.use, d1.use, 0], m: [d0.m, d1.m, NONE],
      name: sc.name!, t1: tm!.tex, t2: engine!.blank,
      rect: [sc.rect[0] * dpr, sc.rect[1] * dpr, sc.rect[2] * dpr, sc.rect[3] * dpr],
      T: [sc.T[0] * dpr, sc.T[1] * dpr],
      S, rot, z,
      l1: [1 / p1, 1 / (p1 * tm!.aspect), tm!.deep.x / tm!.w, tm!.deep.y / tm!.h],
      l2: [0, 0, 0, 0],
      v1: base + (1 - base) * smooth(clamp(lz / 1.5)),
      v2: 0,
      flood: 1 - smooth(clamp(p / 0.16)),
      intro: 1,
      cell: 8,
      ptr: [ptr.x * dpr, ptr.y * dpr, ptr.a * 0.83 * smooth(clamp((p - 0.9) / 0.1))],
      ptrR: (phone ? 130 : 230) * dpr,
      ids: sc.ids,
      c0: C.ultra, c1: C.bone, c2: C.verm, c3: C.ink, cf: C.bone,
    };
  }

  /** `lead` starts a scene early, while its screen is still rising into view */
  const progress = (sc: Scene, vh: number, lead = 0) => {
    const r = sc.pin.getBoundingClientRect();
    const span = r.height - vh;
    const pre = vh * lead;
    return { vis: r.bottom > 0 && r.top < vh, p: span < 8 ? -1 : clamp((pre - r.top) / (span + pre)), top: r.top };
  };
  const CLOSE_LEAD = 0.7;

  function paint(sc: Scene, frame: FlightFrame, dpr: number, sig: string) {
    if (!engine || sc.sig === sig) return;
    sc.sig = sig;
    const W = Math.round(sc.w * dpr);
    const H = Math.round(sc.h * dpr);
    if (sc.cv.width !== W || sc.cv.height !== H) {
      sc.cv.width = W;
      sc.cv.height = H;
    }
    engine.drawFlight(sc.ctx, W, H, frame);
  }

  let heroP = 0;
  /** the flight is over by the time the path section starts sliding over the pin */
  let heroEnd = 0.8;
  let closeP = reduced ? 1 : 0;
  function drawScenes(vh: number, crisp: boolean) {
    if (!engine || !ready) return;
    const dpr = crisp ? dprStill() : dprLive();
    if (hero) {
      const s = progress(hero, vh);
      if (s.vis) {
        heroP = reduced || s.p < 0 ? 0 : s.p;
        const sig = `${heroP.toFixed(5)}|${dpr.toFixed(2)}|${intro.toFixed(3)}|${ptr.x.toFixed(0)},${ptr.y.toFixed(0)},${ptr.a.toFixed(3)}`;
        paint(hero, heroFrame(hero, heroP, dpr), dpr, sig);
      }
    }
    if (close) {
      const s = progress(close, vh, CLOSE_LEAD);
      if (s.vis) {
        closeP = reduced || s.p < 0 ? 1 : s.p;
        const sig = `${closeP.toFixed(5)}|${dpr.toFixed(2)}|${ptr.x.toFixed(0)},${ptr.y.toFixed(0)},${ptr.a.toFixed(3)}`;
        paint(close, closeFrame(close, closeP, dpr), dpr, sig);
      }
    }
  }
  /** one sharp frame once things come to rest */
  function still() {
    if (dead || document.hidden) return;
    drawScenes(innerHeight, true);
  }

  /* ---------- DOM type: settle from own letters ----------
     The real text never changes while this runs, so the layout cannot move:
     it is only painted clear, and each of its lines is replayed in an
     absolutely placed copy that shuffles its own letters and locks them in
     reading order. Lines are fixed up front, so nothing re-wraps either.
     The copies are placed from layout offsets inside the heading, never from
     viewport rectangles: on iOS Safari the rectangle of a text range and the
     rectangle of its element can disagree while a page is still settling, which
     left a copy drawn well below a heading that had been painted clear. Range
     rectangles are used only against each other (line to line). If the place
     does not come out inside the heading, or the run is cut short for any
     reason, the real text simply stays visible. */
  const settling = new WeakMap<HTMLElement, () => void>();
  const running = new Set<() => void>();
  function settleText(node: HTMLElement, to?: string, ms = 520) {
    settling.get(node)?.();
    if (to !== undefined && node.textContent !== to) node.textContent = to;
    const final = node.textContent ?? '';
    const text = node.firstChild;
    const pool = [...new Set(final.replace(/[^\p{L}\p{N}]/gu, ''))];
    if (reduced || !pool.length || !text || text.nodeType !== 3 || !document.createRange) return;
    // Touch screens (iOS Safari misplaced the copies): shuffle the text itself, no
    // copies. Only for one-line headings, so the layout cannot re-wrap.
    if (matchMedia('(hover: none)').matches) {
      if (!/nowrap|pre/.test(getComputedStyle(node).whiteSpace)) return;
      const t = text as Text;
      const t0 = performance.now();
      const dur = ms + final.length * 9;
      let over = false;
      const end = () => {
        if (over) return;
        over = true;
        t.data = final;
        settling.delete(node);
        running.delete(end);
      };
      settling.set(node, end);
      running.add(end);
      const tick = () => {
        if (dead || over) return end();
        const k = clamp((performance.now() - t0) / dur);
        const n = Math.floor(outCubic(k) * final.length);
        let out = '';
        for (let i = 0; i < final.length; i++) out += i < n || !/[\p{L}\p{N}]/u.test(final[i]) ? final[i] : pool[(Math.random() * pool.length) | 0];
        t.data = out;
        if (k < 1) requestAnimationFrame(tick);
        else end();
      };
      requestAnimationFrame(tick);
      return;
    }
    let host: HTMLElement = node;
    while (getComputedStyle(host).display === 'inline' && host.parentElement) host = host.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    if (!host.offsetWidth) return;
    // where the text begins, measured by layout from the host itself
    const mark = document.createElement('span');
    node.insertBefore(mark, text);
    const x0 = mark.offsetLeft;
    const y0 = mark.offsetTop;
    const anchored = mark.offsetParent === host;
    mark.remove();
    if (!anchored) return;
    // where each line of the finished text starts and what it holds
    const range = document.createRange();
    const lines: { from: number; to: number; x: number; y: number; w: number }[] = [];
    let lastTop = -1e9;
    let first: DOMRect | null = null;
    let lineLeft = 0;
    for (let i = 0; i < final.length; i++) {
      if (/\s/.test(final[i])) continue;
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const r = range.getBoundingClientRect();
      first ??= r;
      if (Math.abs(r.top - lastTop) > r.height * 0.5) {
        lines.push({ from: i, to: i + 1, x: x0 + (r.left - first.left), y: y0 + (r.top - first.top), w: r.width });
        lastTop = r.top;
        lineLeft = r.left;
      } else {
        const l = lines[lines.length - 1];
        l.to = i + 1;
        l.w = r.right - lineLeft;
      }
    }
    // every copy must land inside the heading it replaces; otherwise leave the heading alone
    const tall = host.offsetHeight;
    if (!lines.length || lines.some((l) => l.y < -tall || l.y > tall || l.x < -4 || l.x > host.offsetWidth)) return;
    const lh = getComputedStyle(node).lineHeight;
    const spans = lines.map((l) => {
      const sp = document.createElement('span');
      sp.setAttribute('aria-hidden', 'true');
      sp.style.cssText = `position:absolute;left:${l.x}px;top:${l.y}px;white-space:pre;pointer-events:none;-webkit-text-fill-color:currentcolor;line-height:${lh};transform-origin:0 50%;`;
      host.appendChild(sp);
      return sp;
    });
    node.style.setProperty('-webkit-text-fill-color', 'transparent');
    let timer = 0;
    let guard = 0;
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      clearTimeout(guard);
      spans.forEach((sp) => sp.remove());
      node.style.removeProperty('-webkit-text-fill-color');
      settling.delete(node);
      running.delete(end);
    };
    settling.set(node, end);
    running.add(end);
    const t0 = performance.now();
    const dur = ms + final.length * 9;
    // whatever happens to the timers, the real text is back shortly after the run should have ended
    guard = window.setTimeout(end, dur + 700);
    const step = () => {
      if (dead || over) return end();
      const k = clamp((performance.now() - t0) / dur);
      const n = Math.floor(outCubic(k) * final.length);
      lines.forEach((l, li) => {
        let out = '';
        for (let i = l.from; i < l.to; i++) out += i < n || !/[\p{L}\p{N}]/u.test(final[i]) ? final[i] : pool[(Math.random() * pool.length) | 0];
        const sp = spans[li];
        sp.textContent = out;
        // shuffled letters have other widths; the line is held to the width it will end at
        const w = sp.offsetWidth;
        sp.style.transform = w ? `scaleX(${(l.w / w).toFixed(4)})` : '';
      });
      if (k < 1) timer = window.setTimeout(step, 42);
      else end();
    };
    step();
  }

  /* ---------- picture plates ---------- */
  interface Ripple { x: number; y: number; t0: number; life: number; reach: number }
  class Plate {
    el: HTMLElement;
    cv: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    img: HTMLImageElement | null;
    vid: HTMLVideoElement | null;
    cap: HTMLElement | null;
    vbtn: HTMLButtonElement | null;
    thumbs: HTMLButtonElement[];
    title: HTMLElement | null;
    shots: Shot[];
    idx = 0;
    tex: WebGLTexture | null = null;
    texW = 1;
    has = false;
    failed = false;
    near = false;
    vis = false;
    p = reduced ? 1 : 0;
    target = 0;
    hold = false;
    paused = false;
    said = false;
    drawn = false;
    swap: { to: number; t0: number; done: boolean } | null = null;
    rips: Ripple[] = [];
    ramp: number[];
    ink: RGB;
    w = 0;
    h = 0;
    seed: number;

    once: boolean;
    latched = false;
    /** when it came into view: a picture never waits on the scroll to become itself */
    seenAt = 0;
    /** already on screen when the stage arrived: it has been seen as a picture, so it stays one */
    instant = false;
    started = false;
    playable = false;
    asked = false;

    constructor(el: HTMLElement, public pj: PlateSpec, i: number) {
      this.el = el;
      this.cv = q<HTMLCanvasElement>('canvas.f-fx', el);
      this.ctx = this.cv.getContext('2d')!;
      this.img = el.querySelector('img.f-pm');
      this.vid = el.querySelector('video.f-pm');
      const wrap = el.closest<HTMLElement>('[data-plate-wrap]') ?? el.parentElement!;
      this.cap = wrap.querySelector('.f-cap');
      this.vbtn = wrap.querySelector('.f-vbtn');
      this.thumbs = qa<HTMLButtonElement>('.f-th', wrap);
      this.title = wrap.querySelector('h3 .f-rs');
      this.shots = pj.shots;
      this.ramp = atlas ? rampFor(pj.name, atlas) : [0];
      this.ink = hex(pj.ink);
      this.seed = i * 7.31 + 1.7;
      this.once = !!pj.once;
      if (!this.once) this.bind();
      else this.thumbs.forEach((b, k) => on(b, 'click', () => this.go(k)));
    }

    get shot(): Shot | undefined { return this.shots[this.idx]; }

    private bind() {
      const el = this.el;
      this.thumbs.forEach((b, i) => on(b, 'click', () => this.go(i)));
      if (this.vbtn) on(this.vbtn, 'click', () => this.toggle());
      let downAt = 0;
      let holdT = 0;
      const pos = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      };
      on(el, 'pointerdown', (e: PointerEvent) => {
        if (reduced || e.button > 0) return;
        downAt = performance.now();
        const { x, y } = pos(e);
        this.ripple(x, y, true);
        // keep holding and the picture stays set in type until you let go
        holdT = window.setTimeout(() => {
          this.hold = true;
          el.dataset.hold = '1';
          kick();
        }, 240);
      });
      const up = (e: PointerEvent) => {
        clearTimeout(holdT);
        const wasHold = this.hold;
        this.hold = false;
        delete el.dataset.hold;
        if (e.type === 'pointerup' && !wasHold && downAt && performance.now() - downAt < 400 && this.shot?.kind === 'video') this.toggle();
        downAt = 0;
        kick();
      };
      on(el, 'pointerup', up);
      on(el, 'pointercancel', up);
      on(el, 'pointerleave', up);
      on(el, 'contextmenu', (e: Event) => { if (this.hold) e.preventDefault(); });
    }

    ripple(x: number, y: number, big: boolean) {
      if (this.failed) return;
      this.rips.push({ x, y, t0: performance.now(), life: big ? 900 : 620, reach: big ? Math.hypot(this.w, this.h) * 0.7 : 170 });
      if (this.rips.length > 3) this.rips.shift();
      kick();
    }

    toggle() {
      if (!this.vid || this.shot?.kind !== 'video') return;
      this.paused = !this.vid.paused;
      if (this.paused) this.vid.pause();
      else void this.vid.play().catch(() => {});
      this.label();
    }

    label() {
      if (!this.vbtn) return;
      const isVid = this.shot?.kind === 'video';
      this.vbtn.hidden = !isVid;
      if (isVid) this.vbtn.textContent = this.vid && !this.vid.paused ? 'Pause' : 'Play';
    }

    /** bring another screen up: the picture goes back to type and comes out as the new one */
    go(i: number) {
      if (i === this.idx || !this.shots[i]) return;
      this.thumbs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      if (this.cap) settleText(this.cap, this.shots[i].label, 300);
      if (reduced || !engine) {
        this.idx = i;
        this.show();
        this.loadTex();
        return;
      }
      this.swap = { to: i, t0: performance.now(), done: false };
      kick();
    }

    /** put the current shot's media in the frame */
    show() {
      const s = this.shot;
      if (!s) return;
      const fit = s.w / s.h < 1 === this.pj.aspect < 1 || Math.abs(s.w / s.h - this.pj.aspect) < 0.12 ? 'cover' : 'contain';
      this.el.dataset.fit = fit;
      if (s.kind === 'video' && this.vid) {
        if (this.img) this.img.hidden = true;
        this.vid.hidden = false;
        if (this.vid.getAttribute('src') !== s.mp4) {
          this.vid.poster = s.src;
          this.vid.src = s.mp4!;
          this.vid.load();
        }
        this.paused = false;
      } else if (this.img) {
        if (this.vid) {
          this.vid.pause();
          this.vid.hidden = true;
        }
        this.img.hidden = false;
        if (this.img.getAttribute('src') !== s.src) {
          if (s.src2x) this.img.srcset = `${s.src} 1x, ${s.src2x} 2x`;
          else this.img.removeAttribute('srcset');
          this.img.src = s.src;
        }
        this.img.alt = `${this.pj.name}: ${s.label}`;
      }
      this.label();
    }

    imgRect(): [number, number, number, number] {
      const s = this.shot;
      const a = s ? s.w / s.h : this.pj.aspect;
      const cover = this.el.dataset.fit !== 'contain';
      const wide = a > this.w / this.h;
      if (cover === wide) {
        const w = this.h * a;
        return [(this.w - w) / 2, 0, w, this.h];
      }
      const h = this.w / a;
      return [0, cover ? 0 : (this.h - h) / 2, this.w, h];
    }

    loadTex() {
      if (!engine) return;
      const s = this.shot;
      this.has = false;
      const src: HTMLCanvasElement | null = this.el.querySelector('canvas.f-pm');
      if (src) {
        this.tex = engine.imageTexture(src, this.tex ?? undefined);
        this.texW = src.width;
        this.has = true;
        return;
      }
      if (!s) return;
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        if (dead || !engine || this.shot !== s) return;
        const W = Math.min(this.once ? 512 : 1024, im.naturalWidth);
        const H = Math.round((W * im.naturalHeight) / im.naturalWidth);
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        c.getContext('2d')!.drawImage(im, 0, 0, W, H);
        this.tex = engine.imageTexture(c, this.tex ?? undefined);
        this.texW = W;
        this.has = true;
        kick();
      };
      im.onerror = () => {
        this.failed = true;
        kick();
      };
      im.src = s.src;
    }

    measure() {
      this.w = this.el.clientWidth;
      this.h = this.el.clientHeight;
    }

    /** returns true while it still has somewhere to go */
    step(now: number, dt: number, vh: number, moved: boolean): boolean {
      if (moved || !this.w) {
        const r = this.el.getBoundingClientRect();
        this.vis = r.bottom > -60 && r.top < vh + 60;
        if (!this.near && r.top < vh * 2.4 && r.bottom > -vh) {
          this.near = true;
          this.measure();
          this.loadTex();
        }
        this.target = reduced ? 1 : clamp((vh * 0.99 - r.top) / (vh * 0.55));
        const inView = r.bottom > 48 && r.top < vh - 48;
        if (!this.started) {
          this.started = true;
          if (inView && !turn && !veil.pending) {
            this.instant = true;
            this.p = 1;
          }
        }
        if (inView && !this.seenAt) this.seenAt = now;
        else if (!inView && r.top >= vh - 48) {
          this.seenAt = 0;
          this.instant = false;
        }
        this.playable = r.top < vh * 0.82 && r.bottom > vh * 0.18;
        if (this.vid && !this.playable && !this.vid.paused) {
          this.vid.pause();
          this.label();
        }
      }
      if (!this.near || this.latched) return false;
      // scroll resolves it; if the scroll stops short, it finishes on its own within a second
      const floor = this.instant ? 1 : this.seenAt ? smooth(clamp((now - this.seenAt - 240) / 820)) : 0;
      let want = this.failed ? 1 : this.has || this.instant ? Math.max(this.target, floor) : 0;
      let busy = this.seenAt > 0 && floor < 1;
      if (this.swap) {
        const OUT = 230;
        const IN = 560;
        const k = now - this.swap.t0;
        busy = true;
        if (k < OUT) want = Math.min(want, mix(1, 0.24, smooth(k / OUT)));
        else {
          if (!this.swap.done) {
            this.swap.done = true;
            this.idx = this.swap.to;
            this.show();
            this.loadTex();
          }
          if (!this.has && !this.failed) {
            this.swap.t0 = now - OUT;
            want = Math.min(want, 0.24);
          } else {
            const j = clamp((k - OUT) / IN);
            want = Math.min(want, mix(0.24, 1, outCubic(j)));
            if (j >= 1) this.swap = null;
          }
        }
        this.p = want;
      } else if (this.hold) {
        want = Math.min(want, 0.3);
        this.p += (want - this.p) * Math.min(1, dt / 90);
        busy = true;
      } else {
        const max = dt / 640;
        this.p += clamp(want - this.p, -max * 1.8, max);
      }
      // a recording starts as soon as its picture has arrived, wherever the scroll stopped
      if (this.vid && this.playable && this.p > 0.99 && !this.paused && this.vid.paused && this.shot?.kind === 'video' && !reduced && !this.asked) {
        this.asked = true;
        void this.vid.play().then(() => this.label()).catch(() => {}).finally(() => { this.asked = false; });
      }
      if (!this.said && this.p > 0.3 && this.title) {
        this.said = true;
        settleText(this.title);
      }
      this.rips = this.rips.filter((r) => now - r.t0 < r.life);
      if (this.once && this.p >= 0.9995 && (this.has || this.failed)) {
        // a gallery picture has arrived for good: hand its texture back
        this.latched = true;
        engine?.free(this.tex);
        this.tex = null;
      }
      const active = this.p < 0.9995 || this.rips.length > 0;
      if (active && this.vis) this.draw(now);
      else if (this.drawn) {
        this.ctx.clearRect(0, 0, this.cv.width, this.cv.height);
        this.drawn = false;
      }
      return busy || this.rips.length > 0 || Math.abs(want - this.p) > 0.0006;
    }

    draw(now: number) {
      if (!engine || !atlas) return;
      const dpr = dprLive();
      if (!this.w) this.measure();
      const W = Math.round(this.w * dpr);
      const H = Math.round(this.h * dpr);
      if (!W || !H) return;
      if (this.cv.width !== W || this.cv.height !== H) {
        this.cv.width = W;
        this.cv.height = H;
      }
      const r = this.imgRect();
      const big = phone ? 17 : 27;
      const small = phone ? 4 : 5;
      const cell = this.p >= 0.9995 ? (phone ? 9 : 11) : big * Math.pow(small / big, smooth(clamp(this.p / 0.86)));
      const rip = new Array(12).fill(0);
      this.rips.forEach((rp, i) => {
        const a = clamp((now - rp.t0) / rp.life);
        rip[i * 4] = rp.x * dpr;
        rip[i * 4 + 1] = rp.y * dpr;
        rip[i * 4 + 2] = outCubic(a) * rp.reach * dpr;
        rip[i * 4 + 3] = Math.pow(1 - a, 1.4);
      });
      engine.drawPlate(this.ctx, W, H, {
        src: this.tex ?? engine.blank,
        img: [r[0] * dpr, r[1] * dpr, r[2] * dpr, r[3] * dpr],
        cell: cell * dpr,
        p: this.p,
        has: this.has ? 1 : 0,
        ramp: this.ramp,
        seed: this.seed,
        texel: this.texW / Math.max(1, r[2] * dpr),
        ink: this.ink,
        deep: C.ink,
        paper: C.bone,
        rip,
      });
      this.drawn = true;
    }
  }
  let plates: Plate[] = [];

  /** a project with nothing captured yet gets its name, set as a plate */
  function typePlates() {
    qa<HTMLCanvasElement>('canvas.f-pm').forEach((cv) => {
      const fig = cv.closest<HTMLElement>('.f-plate')!;
      const pj = o.plates[Number(fig.dataset.plate)];
      const W = 1400;
      const H = Math.round(W / pj.aspect);
      cv.width = W;
      cv.height = H;
      const c = cv.getContext('2d')!;
      c.fillStyle = pj.ink;
      c.fillRect(0, 0, W, H);
      const pad = W * 0.055;
      const L = layoutLockup(pj.name.toUpperCase().split(' '), W - pad * 2, { maxRatio: (H - pad * 2) / (W - pad * 2), gap: 0.14 });
      c.fillStyle = o.colors.bone;
      drawLockup(c, L, pad, (H - L.h) / 2);
    });
  }

  /* ---------- header, chapters, pins ---------- */
  const header = q<HTMLElement>('.f-hd');
  const sections = qa<HTMLElement>('main [data-tone]');
  const chapters = qa<HTMLElement>('.f-ch');
  const pathEl = root.querySelector<HTMLElement>('.f-path');
  let chHover = -1;
  let chPin = -1; // a month picked on the axis by click or tap stays picked
  let chOn = -1;
  let tone = '';
  const setCh = (i: number) => {
    if (i === chOn) return;
    chOn = i;
    chapters.forEach((c, k) => c.toggleAttribute('data-on', k === i));
  };

  function chrome(vh: number) {
    let t = 'bone';
    let hide = false;
    const hh = header.offsetHeight;
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= hh * 0.6 && r.bottom > hh * 0.6) t = s.dataset.tone!;
    }
    if (hero && reduced) {
      // no flight: the opening is one still screen, and the header sits clear on it
      const r = hero.pin.getBoundingClientRect();
      if (r.top <= hh * 0.6 && r.bottom > hh * 0.6) t = 'clear';
    }
    if (hero && !reduced) {
      const s = progress(hero, vh);
      if (s.vis && s.p >= 0) {
        const landed = 0.985;
        t = s.p < landed ? 'clear' : 'ink';
        hide = s.p > 0.02 && s.p < landed;
        hero.stick.style.setProperty('--p', s.p.toFixed(4));
        hero.stick.toggleAttribute('data-away', s.p > 0.06);
      }
    }
    if (close) {
      const s = progress(close, vh, CLOSE_LEAD);
      if (s.vis) {
        const p = reduced || s.p < 0 ? 1 : s.p;
        if (s.top <= hh * 0.6) {
          t = p < 0.3 ? 'bone' : 'clear';
          hide = p >= 0.3 && p < 0.9;
        }
        close.stick.style.setProperty('--p', p.toFixed(4));
        close.stick.toggleAttribute('data-away', p < 0.78);
      }
    }
    const next = `${t}${hide ? ' hide' : ''}`;
    if (next !== tone) {
      tone = next;
      header.dataset.tone = t;
      header.toggleAttribute('data-hide', hide);
    }
    if (pathEl && chapters.length) {
      const pr = pathEl.getBoundingClientRect();
      if (pr.bottom > 0 && pr.top < vh) {
        if (chHover >= 0) setCh(chHover);
        else if (chPin >= 0) setCh(chPin);
        else {
          let best = 0;
          let bd = Infinity;
          chapters.forEach((c, i) => {
            const r = c.getBoundingClientRect();
            const d = Math.abs((r.top + r.bottom) / 2 - vh * 0.48);
            if (d < bd) { bd = d; best = i; }
          });
          setCh(best);
        }
      }
    }
  }

  /* section titles and chapter names settle from their own letters the first time they arrive */
  if (!reduced && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        settleText(e.target as HTMLElement, undefined, 620);
      }),
      { rootMargin: '0px 0px -12% 0px' },
    );
    qa<HTMLElement>('[data-settle]').forEach((n) => io.observe(n));
    off.push(() => io.disconnect());
  }

  /* ---------- the page turn ---------- */
  let turn: { dir: 1 | -1; t0: number; ink: RGB; then?: () => void } | null = null;
  function drawTurn(p: number, ink: RGB) {
    if (!engine || !atlas) return;
    const cv = veilCanvas();
    const dpr = dprLive();
    const W = Math.round(innerWidth * dpr);
    const H = Math.round(innerHeight * dpr);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    engine.drawPlate(cv.getContext('2d')!, W, H, {
      src: engine.blank, img: [0, 0, W, H], cell: (phone ? 15 : 24) * (1.5 - p * 0.5) * dpr, p, has: 0,
      ramp: rampFor('BHAWESHVERMA', atlas), seed: 4.2, texel: 1, ink, deep: C.ink, paper: C.bone, rip: new Array(12).fill(0),
    });
  }
  on(root, 'click', (e: MouseEvent) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#/"]');
    if (!a || a.dataset.go || a.target === '_blank') return;
    const href = a.getAttribute('href')!;
    if (href === location.hash || reduced || !engine || !ready || turn) return;
    e.preventDefault();
    const ink = a.dataset.ink || o.colors.ultra;
    veil.pending = { ink };
    turn = { dir: -1, t0: performance.now(), ink: hex(ink), then: () => { location.hash = href.slice(1); } };
    kick();
  });

  /* ---------- fly in on a press, for anyone who would rather not scroll ---------- */
  let fly: { from: number; to: number; t0: number; ms: number } | null = null;
  const stopFly = () => { fly = null; };

  function update(now: number, dt: number): boolean {
    const vh = innerHeight;
    let more = false;
    if (fly) {
      const k = clamp((now - fly.t0) / fly.ms);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      window.scrollTo(0, mix(fly.from, fly.to, e));
      scrolled = true;
      if (k >= 1) fly = null;
      else more = true;
    }
    if (turn) {
      const k = clamp((now - turn.t0) / (turn.dir < 0 ? 300 : 680));
      drawTurn(turn.dir < 0 ? mix(1, 0.36, smooth(k)) : mix(0.36, 1, outCubic(k)), turn.ink);
      more = true;
      if (k >= 1) {
        const done = turn;
        turn = null;
        if (done.dir > 0) dropVeil();
        done.then?.();
      }
    }
    if (intro < 1 && ready) {
      if (!introT0) introT0 = now;
      intro = clamp((now - introT0) / 1150);
      if (heroP > 0.03) intro = 1;
      more = more || intro < 1;
    }
    // pointer light eases after the pointer
    ptr.x += (ptr.tx - ptr.x) * Math.min(1, dt / 70);
    ptr.y += (ptr.ty - ptr.y) * Math.min(1, dt / 70);
    if (ptr.fade && now > ptr.fade) { ptr.ta = 0; ptr.fade = 0; }
    ptr.a += (ptr.ta - ptr.a) * Math.min(1, dt / 160);
    if (Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > 0.6 || Math.abs(ptr.ta - ptr.a) > 0.004 || ptr.fade) more = true;
    else { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.a = ptr.ta; }

    const moved = scrolled;
    scrolled = false;
    if (moved) chrome(vh);
    drawScenes(vh, false);
    for (const pl of plates) if (pl.step(now, dt, vh, moved)) more = true;
    return more;
  }

  /* ---------- wiring ---------- */
  on(window, 'scroll', () => { scrolled = true; kick(); }, { passive: true });
  // a tab that is put away mid-run must not keep a heading painted clear
  on(window, 'pagehide', () => running.forEach((end) => end()));
  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      running.forEach((end) => end());
      cancelAnimationFrame(raf);
      raf = 0;
      plates.forEach((p) => p.vid?.pause());
    } else {
      scrolled = true;
      kick();
    }
  });
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) on(window, ev, stopFly, { passive: true });

  const pointerScene = (sc: Scene | null) => {
    if (!sc || reduced) return;
    on(sc.stick, 'pointermove', (e: PointerEvent) => {
      const r = sc.stick.getBoundingClientRect();
      ptr.tx = e.clientX - r.left;
      ptr.ty = e.clientY - r.top;
      if (ptr.a < 0.02) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
      ptr.ta = 1;
      ptr.fade = e.pointerType === 'mouse' ? 0 : performance.now() + 900;
      kick();
    });
    on(sc.stick, 'pointerdown', (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      const r = sc.stick.getBoundingClientRect();
      ptr.x = ptr.tx = e.clientX - r.left;
      ptr.y = ptr.ty = e.clientY - r.top;
      ptr.ta = 1;
      ptr.fade = performance.now() + 1100;
      kick();
    });
    on(sc.stick, 'pointerleave', () => { ptr.ta = 0; kick(); });
  };
  pointerScene(hero);
  pointerScene(close);

  const goTo = (y: number) => window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  qa<HTMLElement>('[data-go]').forEach((b) =>
    on(b, 'click', (e: Event) => {
      e.preventDefault();
      const to = b.dataset.go;
      if (to === 'top') goTo(0);
      else if (to === 'contact') goTo(document.documentElement.scrollHeight);
      else {
        const t = root.querySelector<HTMLElement>(`.f-${to}`);
        if (t) goTo(t.getBoundingClientRect().top + scrollY - 1);
      }
    }),
  );
  qa<HTMLElement>('[data-fly]').forEach((b) =>
    on(b, 'click', (e: Event) => {
      e.stopPropagation();
      if (!hero) return;
      const end = hero.pin.offsetTop + hero.pin.offsetHeight - innerHeight;
      if (reduced) return void window.scrollTo(0, hero.pin.offsetTop + hero.pin.offsetHeight);
      const from = scrollY;
      fly = { from, to: end + 2, t0: performance.now(), ms: 2600 + 3800 * clamp((end - from) / Math.max(1, end)) };
      kick();
    }),
  );
  // keyboard users land on the contact details, so bring the close to rest for them
  if (close) on(close.stick, 'focusin', () => { if (closeP < 0.95) window.scrollTo(0, document.documentElement.scrollHeight); });

  chapters.forEach((c, i) => {
    on(c, 'pointerenter', (e: PointerEvent) => { if (e.pointerType === 'mouse') { chHover = i; setCh(i); } });
    on(c, 'focusin', () => { chHover = i; setCh(i); });
  });
  const list = root.querySelector<HTMLElement>('.f-chapters');
  if (list) {
    on(list, 'pointerleave', () => { chHover = -1; scrolled = true; kick(); });
    on(list, 'focusout', () => { chHover = -1; scrolled = true; kick(); });
  }
  /* the time axis scrubs: point at a month and its chapter answers */
  const axis = root.querySelector<HTMLElement>('.f-axis');
  if (axis) {
    const total = Number(axis.dataset.total);
    const spans = chapters.map((c) => [Number(c.dataset.start), Number(c.dataset.end)]);
    const mark = q<HTMLElement>('.f-axis-mark', axis);
    const read = q<HTMLElement>('.f-axis-read', axis);
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let pinK = -1;
    const show = (k: number) => {
      const m = Math.min(total - 1, Math.floor(k * total));
      const abs = 10 + m; // month 0 is November 2021
      mark.style.left = `${k * 100}%`;
      read.textContent = `${MONTHS[abs % 12]} ${2021 + Math.floor(abs / 12)}`;
      axis.dataset.live = '1';
      return spans.findIndex(([a, b]) => m >= a && m < b);
    };
    const at = (e: PointerEvent) => {
      const r = axis.getBoundingClientRect();
      return clamp((e.clientX - r.left) / r.width);
    };
    const scrub = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return; // touch: only a tap picks
      const hit = show(at(e));
      chHover = hit;
      if (hit >= 0) setCh(hit);
    };
    on(axis, 'pointermove', scrub);
    on(axis, 'click', (e: MouseEvent) => {
      const k = at(e as PointerEvent);
      const hit = show(k);
      if (hit < 0) return;
      pinK = k;
      chPin = hit;
      chHover = -1;
      setCh(hit);
      chapters[hit].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    });
    on(axis, 'pointerleave', () => {
      chHover = -1;
      if (pinK >= 0) show(pinK);
      else delete axis.dataset.live;
      scrolled = true;
      kick();
    });
  }

  const copyBtn = root.querySelector<HTMLButtonElement>('[data-copy]');
  if (copyBtn) {
    let back = 0;
    const lab = q<HTMLElement>('span', copyBtn);
    on(copyBtn, 'click', async () => {
      let ok = true;
      try {
        await navigator.clipboard.writeText(o.email);
      } catch {
        ok = false;
        const sel = getSelection();
        const mail = root.querySelector('.f-email');
        if (sel && mail) {
          sel.removeAllRanges();
          const rg = document.createRange();
          rg.selectNodeContents(mail);
          sel.addRange(rg);
        }
      }
      settleText(lab, ok ? 'Copied' : 'Selected, press copy', 260);
      copyBtn.dataset.done = '1';
      clearTimeout(back);
      back = window.setTimeout(() => {
        if (dead) return;
        delete copyBtn.dataset.done;
        settleText(lab, 'Copy address', 260);
      }, 1900);
    });
  }

  /* ---------- start: wait for the face, then set the type ---------- */
  let lastW = innerWidth;
  let lastH = innerHeight;
  function layout() {
    if (dead) return;
    if (hero && pathEl) {
      const lap = -parseFloat(getComputedStyle(pathEl).marginTop) || 0;
      const span = hero.pin.offsetHeight - innerHeight;
      heroEnd = span > 8 ? clamp(1 - lap / span, 0.5, 1) : 1;
    }
    if (engine && ready && t1 && t2 && tm) {
      if (hero) buildScene(hero, t1, t2);
      if (close) buildScene(close, tm, null);
    }
    plates.forEach((p) => p.measure());
    scrolled = true;
    kick();
  }
  let rz = 0;
  on(window, 'resize', () => {
    // phone address bars resize the viewport on every scroll; only a real change resets the type
    if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 140) return;
    lastW = innerWidth;
    lastH = innerHeight;
    clearTimeout(rz);
    rz = window.setTimeout(layout, 160);
  });

  const start = () => {
    if (dead) return;
    if (engine) {
      try {
        atlas = buildAtlas(72);
        engine.atlas = engine.imageTexture(atlas.canvas);
        const mk = (lines: string[], size: number) => {
          const f = tileField(lines, size);
          return { ...f, tex: engine!.fieldTexture(f, true) };
        };
        if (o.words) {
          t1 = mk(o.words.inside, 1024);
          t2 = mk(o.words.deeper, 1024);
          tm = mk(o.words.mail, 1024);
        }
        ready = true;
        root.dataset.gl = '1';
      } catch {
        engine.dispose();
        engine = null;
        root.classList.add('no-gl');
      }
    }
    typePlates();
    plates = qa<HTMLElement>('.f-plate').map((el, i) => new Plate(el, o.plates[Number(el.dataset.plate)], i));
    plates.forEach((p) => p.show());
    layout();
    root.dataset.ready = '1';
    // arriving from another page of this site: resolve out of the type it left in
    if (veil.pending && engine && ready && !reduced) {
      turn = { dir: 1, t0: performance.now(), ink: hex(veil.pending.ink) };
      veil.pending = null;
      intro = 1;
      kick();
    } else dropVeil();
  };

  let tries = 0;
  const waitFace = () => {
    if (dead) return;
    if (!document.fonts?.load) return void start();
    Promise.all(FACES.map((f) => document.fonts.load(`900 64px "${f}"`))).then((got) => {
      if (got.every((g) => g.length) || ++tries > 24) start();
      else window.setTimeout(waitFace, 120);
    }, start);
  };
  waitFace();
  chrome(innerHeight);

  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    clearTimeout(settle);
    clearTimeout(rz);
    off.forEach((f) => f());
    plates.forEach((p) => p.vid?.pause());
    running.forEach((end) => end());
    if (!veil.pending) dropVeil();
    engine?.dispose();
  };
}
