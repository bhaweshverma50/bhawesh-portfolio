import { useEffect, useMemo, useRef, useState } from 'react';
import { glyph, normalize } from './glyphs';

/* A flip-dot board drawn in canvas 2D. Every disc has two faces (dark, lit).
   Retargeting the board flips only the discs whose face changes, in a
   diagonal wave with per-disc jitter. Nothing runs unless something moves. */

export interface Span {
  t: string;
  /** glyph scale: each dot of the 5x7 glyph becomes s x s discs */
  s?: number;
  /** blank rows after this span */
  gap?: number;
}
export type Frame = Span[];

export const COLORS = {
  board: '#06182b',
  dark: '#123252',
  lit: '#eef5c8',
  edge: '#040d18',
  status: '#ff8f66',
};

interface Line {
  text: string;
  s: number;
  after: number;
}

function measure(frame: Frame, cols: number, padX: number): Line[] {
  const avail = cols - 2 * padX;
  const per = (s: number) => Math.max(1, Math.floor((avail + s) / (6 * s)));
  const out: Line[] = [];
  for (const span of frame) {
    const paras = normalize(span.t).split('\n');
    const longest = Math.max(1, ...paras.flatMap((p) => p.split(' ').map((w) => w.length)));
    let s = span.s ?? 1;
    while (s > 1 && longest > per(s)) s--;
    const max = per(s);
    const spanLines: string[] = [];
    for (const para of paras) {
      let cur = '';
      for (const w of para.split(' ').filter(Boolean)) {
        const next = cur ? `${cur} ${w}` : w;
        if (next.length <= max) {
          cur = next;
          continue;
        }
        if (cur) spanLines.push(cur);
        let rest = w;
        while (rest.length > max) {
          spanLines.push(rest.slice(0, max));
          rest = rest.slice(max);
        }
        cur = rest;
      }
      spanLines.push(cur);
    }
    spanLines.forEach((text, i) =>
      out.push({ text, s, after: i === spanLines.length - 1 ? (span.gap ?? 3) : s + 1 }),
    );
  }
  return out;
}

const linesRows = (lines: Line[]) =>
  lines.reduce((n, l) => n + 7 * l.s + l.after, 0) - (lines.length ? lines[lines.length - 1].after : 0);

function paint(lines: Line[], cols: number, rows: number, padX: number, padY: number): Uint8Array {
  const bits = new Uint8Array(cols * rows);
  let y0 = padY;
  for (const ln of lines) {
    let x0 = padX;
    for (const ch of ln.text) {
      const g = glyph(ch);
      for (let gy = 0; gy < 7; gy++)
        for (let gx = 0; gx < 5; gx++) {
          if (g[gy][gx] !== '#') continue;
          for (let sy = 0; sy < ln.s; sy++)
            for (let sx = 0; sx < ln.s; sx++) {
              const x = x0 + gx * ln.s + sx;
              const y = y0 + gy * ln.s + sy;
              if (x < cols && y < rows) bits[y * cols + x] = 1;
            }
        }
      x0 += 6 * ln.s;
    }
    y0 += 7 * ln.s + ln.after;
  }
  return bits;
}

export function useReduced(): boolean {
  const [r, setR] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setR(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return r;
}

const hexRgb = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
function mix(a: string, b: string, t: number): string {
  const A = hexRgb(a);
  const B = hexRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)},${Math.round(A[1] + (B[1] - A[1]) * k)},${Math.round(A[2] + (B[2] - A[2]) * k)})`;
}

interface Props {
  frames: Frame[];
  index?: number;
  /** fixed column count; the board scales to the wrapper width (and maxH) */
  cols?: number;
  /** fixed disc pitch in css px; columns fill the wrapper width */
  pitch?: number;
  /** size to the text (single or multi frame), needs pitch */
  auto?: boolean;
  maxH?: number;
  padX?: number;
  padY?: number;
  /** start blank and flip in when scrolled into view */
  reveal?: boolean;
  active?: boolean;
  tone?: 'lit' | 'status';
  lift?: boolean;
  startDelay?: number;
  className?: string;
}

interface Layout {
  cols: number;
  rows: number;
  pitch: number;
  bits: Uint8Array[];
}

export function Board({
  frames,
  index = 0,
  cols,
  pitch,
  auto,
  maxH,
  padX = 1,
  padY = 1,
  reveal = true,
  active = true,
  tone = 'lit',
  lift = true,
  startDelay = 0,
  className,
}: Props) {
  const reduced = useReduced();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [w, setW] = useState(0);
  const [seen, setSeen] = useState(false);
  const key = JSON.stringify(frames);

  useEffect(() => {
    if (auto || !wrapRef.current) return;
    const el = wrapRef.current;
    const ro = new ResizeObserver(() => setW(Math.floor(el.clientWidth)));
    ro.observe(el);
    setW(Math.floor(el.clientWidth));
    return () => ro.disconnect();
  }, [auto]);

  const layout = useMemo<Layout | null>(() => {
    const fr: Frame[] = JSON.parse(key);
    let c: number;
    let p: number;
    if (auto) {
      p = pitch ?? 4;
      let wide = 1;
      for (const f of fr) {
        const ls = measure(f, 4000, 0);
        for (const l of ls) wide = Math.max(wide, l.text.length * 6 * l.s - l.s);
      }
      c = wide + 2 * padX;
    } else if (pitch) {
      if (!w) return null;
      p = pitch;
      c = Math.max(8, Math.floor(w / pitch));
    } else {
      if (!w || !cols) return null;
      c = cols;
      p = w / c;
    }
    const all = fr.map((f) => measure(f, c, padX));
    const rows = Math.max(...all.map(linesRows)) + 2 * padY;
    if (!auto && !pitch && maxH) p = Math.min(p, maxH / rows);
    return {
      cols: c,
      rows,
      pitch: p,
      bits: all.map((ls) => paint(ls, c, rows, padX, padY + Math.floor((rows - 2 * padY - linesRows(ls)) / 2))),
    };
  }, [key, cols, pitch, auto, w, maxH, padX, padY]);

  const want = (reduced || !reveal || seen) && active;
  const wantRef = useRef(want);
  const indexRef = useRef(index);
  wantRef.current = want;
  indexRef.current = index;
  const applyRef = useRef<((animate: boolean) => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layout) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { cols: C, rows: R, pitch: P, bits } = layout;
    const mobile = innerWidth < 700;
    const dpr = mobile ? 1 : Math.min(devicePixelRatio || 1, 1.5);
    const W = C * P;
    const H = R * P;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    const litColor = tone === 'status' ? COLORS.status : COLORS.lit;
    const N = C * R;
    const from = new Uint8Array(N);
    const to = new Uint8Array(N);
    const start = new Float32Array(N).fill(-1);
    const dur = new Float32Array(N);
    const Rd = P * 0.43;
    const LR = 3.4;
    const TAU = Math.PI * 2;
    let raf = 0;
    let inView = true;
    let power = 0;
    let ptarget = 0;
    let px = -99;
    let py = -99;
    const special: number[] = [];

    const target = () => (wantRef.current ? bits[Math.min(indexRef.current, bits.length - 1)] : null);
    const t0 = target();
    if (t0) {
      from.set(t0);
      to.set(t0);
    }

    const faceNow = (i: number, now: number) => {
      if (start[i] < 0) return to[i];
      if (now < start[i]) return from[i];
      return (now - start[i]) / dur[i] < 0.5 ? from[i] : to[i];
    };

    applyRef.current = (animate: boolean) => {
      const tb = target();
      const now = performance.now();
      for (let i = 0; i < N; i++) {
        const nv = tb ? tb[i] : 0;
        if (nv === to[i]) continue;
        if (!animate) {
          from[i] = to[i] = nv;
          start[i] = -1;
          continue;
        }
        from[i] = faceNow(i, now);
        to[i] = nv;
        if (from[i] === nv) {
          start[i] = -1;
          continue;
        }
        const c = i % C;
        const r = (i / C) | 0;
        start[i] = now + startDelay + c * 2.2 + r * 5 + Math.random() * 70;
        dur[i] = 190 + Math.random() * 90;
      }
      schedule();
    };

    const draw = (now: number) => {
      let busy = false;
      power += (ptarget - power) * 0.2;
      if (Math.abs(ptarget - power) < 0.01) power = ptarget;
      else busy = true;
      const hasLift = power > 0.01;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = COLORS.board;
      ctx.fillRect(0, 0, W, H);
      const darkPath = new Path2D();
      const litPath = new Path2D();
      special.length = 0;
      for (let r = 0; r < R; r++)
        for (let c = 0; c < C; c++) {
          const i = r * C + c;
          let l = 0;
          if (hasLift) {
            const dx = c + 0.5 - px;
            const dy = r + 0.5 - py;
            const d2 = dx * dx + dy * dy;
            if (d2 < LR * LR) l = (1 - Math.sqrt(d2) / LR) * power;
          }
          const st = start[i];
          let flipping = false;
          if (st >= 0) {
            if (now >= st + dur[i]) {
              from[i] = to[i];
              start[i] = -1;
            } else {
              busy = true;
              flipping = now >= st;
            }
          }
          if (!flipping && l < 0.03) {
            const face = st >= 0 && now < st ? from[i] : to[i];
            const x = (c + 0.5) * P;
            const y = (r + 0.5) * P;
            const path = face ? litPath : darkPath;
            path.moveTo(x + Rd, y);
            path.arc(x, y, Rd, 0, TAU);
          } else {
            special.push(i, l);
          }
        }
      ctx.fillStyle = COLORS.dark;
      ctx.fill(darkPath);
      ctx.fillStyle = litColor;
      ctx.fill(litPath);
      for (let k = 0; k < special.length; k += 2) {
        const i = special[k];
        const l = special[k + 1];
        const c = i % C;
        const r = (i / C) | 0;
        let face = to[i];
        let sx = 1;
        if (start[i] >= 0 && now >= start[i]) {
          const p = (now - start[i]) / dur[i];
          face = p < 0.5 ? from[i] : to[i];
          sx = Math.abs(Math.cos(Math.PI * p));
        }
        const squash = 1 - sx;
        sx *= 1 - 0.38 * l;
        let base = face ? litColor : COLORS.dark;
        if (l > 0) base = face ? mix(litColor, COLORS.edge, 0.22 * l) : mix(COLORS.dark, COLORS.lit, 0.3 * l);
        ctx.fillStyle = squash > 0.02 ? mix(face ? litColor : COLORS.dark, COLORS.edge, squash * 0.8) : base;
        ctx.beginPath();
        ctx.ellipse((c + 0.5) * P, (r + 0.5) * P - 0.05 * P * l, Math.max(Rd * sx, 0.7), Rd, 0, 0, TAU);
        ctx.fill();
      }
      return busy;
    };

    const tick = (now: number) => {
      raf = 0;
      if (draw(now) && inView) schedule();
    };
    function schedule() {
      if (!raf && inView) raf = requestAnimationFrame(tick);
    }

    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        if (inView) {
          setSeen(true);
          schedule();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(canvas);

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rc = canvas.getBoundingClientRect();
      px = (e.clientX - rc.left) / P;
      py = (e.clientY - rc.top) / P;
      ptarget = 1;
      schedule();
    };
    const leave = () => {
      ptarget = 0;
      schedule();
    };
    const canLift = lift && !reduced;
    if (canLift) {
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerleave', leave);
    }
    draw(performance.now());
    return () => {
      applyRef.current = null;
      cancelAnimationFrame(raf);
      io.disconnect();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
    };
  }, [layout, tone, lift, reduced, startDelay]);

  useEffect(() => {
    applyRef.current?.(!reduced);
  }, [want, index, reduced]);

  return (
    <div ref={wrapRef} className={`dm-board${auto ? ' is-auto' : ''}${className ? ` ${className}` : ''}`}>
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
