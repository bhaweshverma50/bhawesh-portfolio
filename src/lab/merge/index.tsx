import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS, ME, POSTS_LIST, WORK, type Chapter, type LabProject } from '../content';
import { acquire, release, type DrawFn, type Engine, type Plate } from '../ascii/engine';
import { NAME_RAMP, WAVE_RAMP, NOW_MONTH, letters, makeHeroDraw, makeMediaDraw, makeTimelineDraw, makeTypesetDraw, type HeroState } from './draws';
import './merge.css';

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@50..150,100..900&family=DotGothic16&family=Red+Hat+Mono:wght@400;500;600;700&display=swap';
const SECTIONS = ['Hello', 'Path', 'Work', 'Writing', 'Contact'] as const;
const RING_STEP = 24;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const pad = (n: number, l = 2) => String(n).padStart(l, '0');
const up = (s: string) => s.toUpperCase();
const yr = (s: string) => s.split(' ')[0];
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const EngCtx = createContext<Engine | null>(null);

/* The glyph atlas is built from the page font, so the font must be in before
   the engine starts. A timeout keeps the page usable if the font host is slow. */
function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setReady(true);
      }
    };
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    const after = () =>
      Promise.all([document.fonts.load('500 46px "Red Hat Mono"'), document.fonts.load('700 80px "Red Hat Mono"'), document.fonts.load('900 40px "Anybody"')])
        .catch(() => undefined)
        .then(finish);
    link.onload = after;
    link.onerror = finish;
    document.head.appendChild(link);
    const t = window.setTimeout(finish, 3000);
    return () => {
      clearTimeout(t);
      link.remove();
    };
  }, []);
  return ready;
}

/* ---------- decode reveal (headings arrive as glyph noise that settles) ---------- */

const SCR = '#%&@*+=<>?/\\|{}[]$';
function scramble(text: string, settled: number) {
  let s = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    s += ch === ' ' || i < settled ? ch : SCR[Math.floor(Math.random() * SCR.length)];
  }
  return s;
}

function Decode({ text, reduced, as: Tag = 'span', armed = true, delay = 0, className }: { text: string; reduced: boolean; as?: 'span' | 'h2' | 'p'; armed?: boolean; delay?: number; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<{ done: boolean; shown: string }>(() => ({ done: reduced, shown: reduced ? text : scramble(text, 0) }));
  useEffect(() => {
    if (reduced || !armed || !ref.current) return;
    let raf = 0;
    let to = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        to = window.setTimeout(() => {
          const t0 = performance.now();
          const dur = Math.min(900, 300 + text.length * 14);
          const tick = (now: number) => {
            const k = Math.min(1, (now - t0) / dur);
            setState(k >= 1 ? { done: true, shown: text } : { done: false, shown: scramble(text, Math.floor(k * text.length * 1.15)) });
            if (k < 1) raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        }, delay);
      },
      { threshold: 0.5 },
    );
    io.observe(ref.current);
    return () => {
      io.disconnect();
      clearTimeout(to);
      cancelAnimationFrame(raf);
    };
  }, [reduced, armed, text, delay]);
  const El = Tag as 'span';
  return (
    <El ref={ref as React.RefObject<HTMLSpanElement>} className={`dc ${className ?? ''}`} data-done={state.done}>
      <span className="dc-real">{text}</span>
      {!state.done && (
        <span className="dc-ghost" aria-hidden="true">
          {state.shown}
        </span>
      )}
    </El>
  );
}

/* ---------- one glyph plate on the shared engine ---------- */

interface PlateProps {
  draw: DrawFn;
  className?: string;
  cell: (w: number) => number;
  radius: (w: number) => number;
  animated?: boolean;
  fps?: number;
  blue?: boolean;
  invert?: () => boolean;
  levels?: () => [number, number, number];
  ramp?: string;
  ramp2?: string;
  terrain?: () => [number, number, number];
  printMs?: number;
  onMove?: (speed: number, x: number) => void;
  onLens?: (on: boolean) => void;
  onPlate?: (p: Plate | null) => void;
  reduced: boolean;
}

function GlyphPlate(props: PlateProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const eng = useContext(EngCtx);
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    if (!eng || !ref.current) return;
    const p = latest.current;
    let idle = 0;
    const plate: Plate = eng.add({
      canvas: ref.current,
      draw: (...a) => latest.current.draw(...a),
      cell: p.cell,
      radius: p.radius,
      animated: p.animated,
      fps: p.fps,
      blue: p.blue,
      invert: p.invert,
      levels: p.levels,
      ramp: p.ramp,
      ramp2: p.ramp2,
      terrain: p.terrain,
      reduced: p.reduced,
      printMs: p.printMs,
      onMove: (s, x) => {
        latest.current.onMove?.(s, x);
        // a lens held still stops repainting: it stays drawn, the loop sleeps
        window.clearTimeout(idle);
        idle = window.setTimeout(() => {
          if (plate.target === 1 && Math.abs(plate.act - 1) < 0.003) {
            plate.target = 0.9999;
            plate.act = 0.9999;
          }
        }, 450);
      },
      onLens: (on) => latest.current.onLens?.(on),
    });
    // sizes come from layout, not from the transformed rect, so 3D cards measure true
    plate.resize = () => {
      const el = plate.el;
      const dpr = eng.dpr;
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      const w = Math.max(2, Math.round(cw * dpr));
      const h = Math.max(2, Math.round(ch * dpr));
      plate.dpr = dpr;
      if (w !== plate.w || h !== plate.h) {
        plate.w = w;
        plate.h = h;
        el.width = w;
        el.height = h;
        plate.src.width = w;
        plate.src.height = h;
      }
      plate.cellPx = Math.max(3, plate.o.cell(cw)) * dpr;
      plate.dirty = true;
      eng.kick();
    };
    plate.resize();
    p.onPlate?.(plate);
    return () => {
      window.clearTimeout(idle);
      latest.current.onPlate?.(null);
      eng.remove(plate);
    };
  }, [eng]);
  return <canvas ref={ref} className={props.className} aria-hidden="true" />;
}

/* ---------- typed log lines ---------- */

function useTypedOnce(total: number, reduced: boolean, ref: React.RefObject<Element | null>) {
  const [n, setN] = useState(reduced ? total : 0);
  const started = useRef(false);
  useEffect(() => {
    if (reduced || !ref.current) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || started.current) return;
        started.current = true;
        io.disconnect();
        const t0 = performance.now();
        const tick = (now: number) => {
          const k = Math.min(total, Math.floor(((now - t0) / 1000) * 150));
          setN(k);
          if (k < total) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.35 },
    );
    io.observe(ref.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [reduced, total, ref]);
  return n;
}

function Typed({ text, from, n }: { text: string; from: number; n: number }) {
  const k = Math.max(0, Math.min(text.length, n - from));
  const typing = n > from && n < from + text.length;
  return (
    <span aria-hidden="true">
      {text.slice(0, k)}
      {typing && <span className="gcaret" />}
      <span className="ghost">{text.slice(k)}</span>
    </span>
  );
}

function spanBar(c: Chapter) {
  const end = c.end ?? NOW_MONTH;
  let s = '';
  for (let i = 0; i < 31; i++) {
    const m = i * 2;
    s += m + 1 >= c.start && m < end ? '#' : '.';
  }
  return s;
}

/* one chapter: a printed dated log line, the place name set in two widths that
   trade as you scroll, then the title and text typed once */
function ChapterBlock({ c, i, reduced }: { c: Chapter; i: number; reduced: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const log = `log ${pad(i + 1)}   ${c.when}   ${c.where}`;
  const segs = [log, c.title, c.text];
  const total = segs.reduce((a, s) => a + s.length, 0);
  const n = useTypedOnce(total, reduced, ref);
  let off = 0;
  const at = segs.map((s) => {
    const o = off;
    off += s.length;
    return o;
  });
  return (
    <article ref={ref} className="chap" data-morph style={{ ['--wa' as string]: 120, ['--wb' as string]: 80 }}>
      <p className="log">
        <span className="sr-only">{log}</span>
        <Typed text={log} from={at[0]} n={n} />
      </p>
      <h3 className="pair" aria-label={c.where}>
        <span className="pw-a" aria-hidden="true">{up(c.where)}</span>
        <span className="pw-b" aria-hidden="true">{up(c.where)}</span>
      </h3>
      <div className="chap-body">
        <p className="chap-title">
          <span className="sr-only">{c.title}</span>
          <Typed text={c.title} from={at[1]} n={n} />
        </p>
        <p className="chap-text">
          <span className="sr-only">{c.text}</span>
          <Typed text={c.text} from={at[2]} n={n} />
        </p>
      </div>
      <p className="chap-bar" aria-hidden="true" style={{ opacity: n >= total ? 1 : 0 }}>
        {spanBar(c)}
      </p>
    </article>
  );
}

function TimelinePlate({ reduced }: { reduced: boolean }) {
  const [lens, setLens] = useState(false);
  const draw = useRef(makeTimelineDraw()).current;
  const touch = matchMedia('(pointer: coarse)').matches;
  return (
    <figure className="time-fig">
      <GlyphPlate
        className="plate time-plate"
        reduced={reduced}
        draw={draw}
        cell={(w) => (w < 520 ? 3.6 : 4.2)}
        radius={(w) => Math.max(70, Math.min(150, w * 0.14))}
        printMs={900}
        blue
        ramp={letters('USEReady Terawe Sanas AI')}
        ramp2={letters('USEReady Terawe Sanas AI')}
        onLens={setLens}
      />
      <figcaption>
        fig. 1 the three jobs on one time axis <span className={lens ? 'on' : ''}>{reduced ? 'static' : lens ? 'lens on' : touch ? 'touch to resolve' : 'point to resolve'}</span>
      </figcaption>
    </figure>
  );
}

/* ---------- tunnel walls ---------- */

type Tone = 'blue' | 'paper' | 'ink';
interface PosterSpec {
  lines: string[];
  tone: Tone;
  vertical?: boolean;
}

/* a typeset wall panel: SVG textLength stretches each line to the edge, so the type is the surface */
function Poster({ lines, tone, vertical }: PosterSpec) {
  if (vertical) {
    return (
      <svg className={`poster ${tone}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <rect width="100" height="100" className="pbg" />
        <text transform="translate(72 97) rotate(-90)" fontSize={58} textLength={94} lengthAdjust="spacingAndGlyphs" className="ptxt">{lines[0]}</text>
      </svg>
    );
  }
  const one = lines.length === 1;
  const size = one ? 54 : 40;
  const ys = one ? [70] : [47, 91];
  return (
    <svg className={`poster ${tone}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <rect width="100" height="100" className="pbg" />
      {lines.map((t, i) => (
        <text key={i} x="3" y={ys[i]} fontSize={size} textLength={94} lengthAdjust="spacingAndGlyphs" className="ptxt">{t}</text>
      ))}
    </svg>
  );
}

/* ---------- strip card: an ASCII render of the project's real media ---------- */

function StripCard({ p, i, reduced, phone }: { p: LabProject; i: number; reduced: boolean; phone: boolean }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const plateRef = useRef<Plate | null>(null);
  const style = useRef<{ invert: boolean; levels: [number, number, number] }>({ invert: false, levels: [0.04, 0.87, 1] }).current;
  const draw = useMemo(() => (p.media ? makeMediaDraw(p, () => imgRef.current, style) : makeTypesetDraw(p)), [p, style]);
  return (
    <figure className={`rcard${p.media ? ' has-media' : ''}`} style={{ ['--i' as string]: i }}>
      <div className="rplate">
        <span className="rfallback">{p.name}</span>
        <GlyphPlate
          className="plate"
          reduced={reduced}
          draw={draw}
          fps={phone ? 24 : 30}
          blue={!p.media}
          invert={() => style.invert}
          levels={() => style.levels}
          ramp={letters(p.name)}
          cell={(w) => (w < 380 ? 5.5 : p.media ? 8 : 7)}
          radius={(w) => Math.max(66, Math.min(120, w * 0.22))}
          printMs={900}
          // a recording plays only while the lens is on it
          onLens={(on) => {
            const pl = plateRef.current;
            if (pl && p.media) {
              pl.o.animated = on;
              if (on) pl.markDirty();
            }
          }}
          onPlate={(pl) => (plateRef.current = pl)}
        />
        {p.media && <img ref={imgRef} className="sr-img" src={p.media} alt="" decoding="async" onLoad={() => plateRef.current?.markDirty()} />}
      </div>
      <figcaption className="rcap">
        <span>{p.name}</span>
        <span className="dm">{p.year}</span>
      </figcaption>
    </figure>
  );
}

/* ---------- page ---------- */

export default function MergePrototype() {
  const root = useRef<HTMLDivElement>(null);
  const fontsReady = useFontsReady();
  const [eng, setEng] = useState<Engine | null>(null);
  const [plain, setPlain] = useState(false);
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 760px)').matches);
  const [landed, setLanded] = useState(reduced);
  const [heroLens, setHeroLens] = useState(false);
  const hero = useRef<HeroState>({ energy: 0, x: 0.5, px: 0, py: 0 });
  const heroPlate = useRef<Plate | null>(null);
  const date = today();
  const flat = mobile || reduced;
  const touch = matchMedia('(pointer: coarse)').matches;
  const fps = mobile ? 24 : 30;

  useEffect(() => {
    if (!fontsReady) return;
    const e = acquire();
    setEng(e);
    const sync = () => setPlain(e.failed);
    sync();
    const off = e.subscribe(sync);
    return () => {
      off();
      release();
    };
  }, [fontsReady]);

  /* Wall words: only names, services, places and years from content.ts. */
  const walls = useMemo(() => {
    const V = (lines: string[], tone: Tone): PosterSpec => ({ lines, tone, vertical: true });
    if (mobile) {
      const t: Tone[] = ['blue', 'paper', 'ink'];
      return {
        left: [V(['VOICE AI'], t[0]), V(['MAC APPS'], t[1]), V([up(ME.first)], t[2])],
        right: [V([up(WORK[2].name)], t[0]), V([up(WORK[3].name)], t[1]), V([up(WORK[1].name)], t[2])],
        top: [{ lines: ['AI TOOLS'], tone: t[1] }, { lines: ['BACKENDS'], tone: t[0] }, { lines: [up(ME.place.split(',')[0])], tone: t[2] }],
        bottom: [...CHAPTERS].reverse().map((c, i) => ({ lines: [`${up(c.where)} ${yr(c.when)}`], tone: t[2 - i] })),
      };
    }
    const left: PosterSpec[] = [
      { lines: [up(ME.first), 'VERMA'], tone: 'blue' },
      { lines: ['VOICE AI', yr(CHAPTERS[2].when)], tone: 'paper' },
      { lines: ['MAC APPS', WORK[4].year], tone: 'ink' },
    ];
    const right: PosterSpec[] = [
      { lines: [up(WORK[1].name), WORK[1].year], tone: 'paper' },
      { lines: [up(WORK[3].name), up(WORK[4].name)], tone: 'blue' },
      { lines: [up(WORK[2].name), up(WORK[6].name)], tone: 'ink' },
    ];
    const top: PosterSpec[] = [
      { lines: ['AI TOOLS'], tone: 'paper' },
      { lines: ['BACKENDS'], tone: 'blue' },
      { lines: [up(ME.place.split(',')[0])], tone: 'ink' },
    ];
    const bottom: PosterSpec[] = CHAPTERS.map((c, i) => ({ lines: [`${up(c.where)} ${yr(c.when)}`], tone: (['blue', 'paper', 'ink'] as Tone[])[i] }));
    return { left, right: [...right].reverse(), top, bottom: [...bottom].reverse() };
  }, [mobile]);

  /* One scroll-driven update, scheduled on demand (scroll, pointer, resize). No standing loop. */
  useEffect(() => {
    const el = root.current!;
    const mqM = matchMedia('(max-width: 760px)');
    const q = <T extends Element>(s: string) => el.querySelector<T>(s)!;
    const qa = <T extends Element>(s: string) => Array.from(el.querySelectorAll<T>(s));
    const intro = q<HTMLElement>('.intro');
    const stage = q<HTMLElement>('.stage');
    const tunnel = q<HTMLElement>('.tunnel');
    const heroEl = q<HTMLElement>('.hero');
    const caption = q<HTMLElement>('.cap');
    const sections = qa<HTMLElement>('[data-sec]');
    const morphs = qa<HTMLElement>('[data-morph]');
    const strip = q<HTMLElement>('.strip');
    const ring = q<HTMLElement>('.ring');
    const cards = qa<HTMLElement>('.rcard');
    const cnt = q<HTMLElement>('.cnt-n');
    const cntName = q<HTMLElement>('.cnt-s');
    const pctEl = q<HTMLElement>('.pct');
    const lineEl = q<HTMLElement>('.ln');
    const fill = q<HTMLElement>('.ruler-fill');
    const stripNo = q<HTMLElement>('.sn-i');
    const stripName = q<HTMLElement>('.sn-n');

    let raf = 0;
    let px = 0, py = 0, tx = 0, ty = 0;
    let lastSec = -1, lastCard = -1, lastPct = '', lastLine = '';
    let lastY = scrollY;
    let phone = mqM.matches;
    let tunnelWill = false;
    let ringWill = false;
    let heroOn = false;
    let landedOnce = false;
    let L = 2400;

    const geometry = () => {
      const W = stage.clientWidth, H = stage.clientHeight;
      const P = H * (phone ? 0.95 : 1.05);
      L = P * (phone ? 2.1 : 2.5);
      el.style.setProperty('--W', `${W}px`);
      el.style.setProperty('--H', `${H}px`);
      el.style.setProperty('--L', `${L}px`);
      el.style.setProperty('--P', `${P}px`);
    };
    geometry();

    const land = () => {
      if (landedOnce) return;
      landedOnce = true;
      setLanded(true);
      const pl = heroPlate.current;
      if (pl && !reduced) {
        // the name prints in as the flight arrives
        pl.o.printMs = 1100;
        pl.print = 0;
        pl.printStart = performance.now();
        pl.markDirty();
      }
    };

    const update = () => {
      raf = 0;
      const vh = innerHeight;
      const y = scrollY;
      const r = intro.getBoundingClientRect();
      const live = !reduced && r.bottom > -50 && r.top < vh;
      let ho = reduced ? 1 : r.bottom <= 0 ? 1 : 0;

      /* tunnel: transforms only while it is on screen */
      if (live) {
        if (!tunnelWill) {
          tunnel.style.willChange = 'transform';
          tunnelWill = true;
        }
        const p = clamp(-r.top / Math.max(1, r.height - vh));
        const k = clamp(p / 0.9);
        const T = L * (0.45 * k + 0.55 * smooth(k));
        px += (tx - px) * 0.09;
        py += (ty - py) * 0.09;
        const tilt = 1 - smooth(k);
        tunnel.style.transform = `rotateX(${(-py * 3.2 * tilt).toFixed(3)}deg) rotateY(${(px * 4 * tilt).toFixed(3)}deg) translateZ(${T.toFixed(1)}px)`;
        caption.style.opacity = String(1 - clamp(p / 0.14));
        caption.style.pointerEvents = p > 0.14 ? 'none' : 'auto';
        ho = smooth(clamp((p - 0.42) / 0.3));
        if (Math.abs(tx - px) + Math.abs(ty - py) > 0.002) schedule();
      } else if (tunnelWill) {
        tunnel.style.willChange = '';
        tunnelWill = false;
      }
      if (!reduced) {
        stage.style.setProperty('--ho', ho.toFixed(3));
        const on = ho > 0.5;
        if (on !== heroOn) {
          heroOn = on;
          heroEl.classList.toggle('live', on);
        }
        stage.classList.toggle('arrived', ho >= 0.999);
        if (ho > 0.12) land();
        /* the waveform answers scroll while the name is on screen */
        const d = Math.abs(y - lastY);
        const pl = heroPlate.current;
        if (pl && ho > 0.4 && r.bottom > 0) {
          if (d > 0) hero.current.energy = Math.min(0.7, hero.current.energy + d / 400);
          if (hero.current.energy > 0.02) pl.o.animated = true;
          pl.markDirty();
        }
      }
      lastY = y;

      /* one instrument header: counter, printed line, readout, ruler */
      const total = document.documentElement.scrollHeight - vh;
      const pct = clamp(y / Math.max(1, total));
      const ptxt = pad(Math.round(pct * 100), 3);
      if (ptxt !== lastPct) {
        lastPct = ptxt;
        pctEl.textContent = ptxt;
      }
      const lh = 24;
      const lines = Math.round(document.documentElement.scrollHeight / lh);
      const line = Math.min(lines, Math.round((y + vh * 0.5) / lh));
      const ltxt = `line ${pad(line, 4)} of ${pad(lines, 4)}`;
      if (ltxt !== lastLine) {
        lastLine = ltxt;
        lineEl.textContent = ltxt;
      }
      fill.style.clipPath = `inset(0 ${(100 - pct * 100).toFixed(2)}% 0 0)`;
      let cur = 0;
      sections.forEach((s, i) => {
        if (s.getBoundingClientRect().top <= vh * 0.45) cur = i;
      });
      if (cur !== lastSec) {
        lastSec = cur;
        cnt.textContent = `${pad(cur + 1)} / ${pad(SECTIONS.length)}`;
        cntName.textContent = SECTIONS[cur];
        if (cur > 0) land();
      }

      /* width morphs on the path */
      if (!reduced) {
        morphs.forEach((m) => {
          const mr = m.getBoundingClientRect();
          if (mr.bottom < -100 || mr.top > vh + 100) return;
          const t = smooth(clamp((vh - mr.top) / (vh + mr.height)));
          m.style.setProperty('--wa', (150 - 100 * t).toFixed(1));
          m.style.setProperty('--wb', (50 + 100 * t).toFixed(1));
        });
      }

      /* curved strip */
      const sr = strip.getBoundingClientRect();
      const stripLive = sr.bottom > -100 && sr.top < vh + 100;
      if (stripLive) {
        const curved = !reduced && !phone;
        if (curved && !ringWill) {
          ring.style.willChange = 'transform';
          ringWill = true;
        }
        const s = curved ? clamp(-sr.top / Math.max(1, sr.height - vh)) : 0;
        const pos = s * (cards.length - 1);
        if (curved) {
          ring.style.setProperty('--ry', `${(-pos * RING_STEP).toFixed(3)}deg`);
          cards.forEach((c, i) => c.style.setProperty('--d', Math.abs(i - pos).toFixed(2)));
        }
        const ci = Math.round(pos);
        if (ci !== lastCard) {
          lastCard = ci;
          stripNo.textContent = `${pad(ci + 1)} / ${pad(cards.length)}`;
          stripName.textContent = WORK[ci].name;
          cards.forEach((c, i) => c.classList.toggle('act', i === ci));
        }
      } else if (ringWill) {
        ring.style.willChange = '';
        ringWill = false;
      }
    };
    function schedule() {
      if (!raf) raf = requestAnimationFrame(update);
    }

    const onPointer = (e: PointerEvent) => {
      if (reduced || phone) return;
      if (intro.getBoundingClientRect().bottom < 0) return;
      tx = (e.clientX / innerWidth - 0.5) * 2;
      ty = (e.clientY / innerHeight - 0.5) * 2;
      hero.current.x = e.clientX / innerWidth;
      schedule();
    };
    const onResize = () => {
      geometry();
      schedule();
    };
    const onMq = () => {
      phone = mqM.matches;
      setMobile(phone);
      geometry();
      tunnel.style.transform = '';
      ring.style.removeProperty('--ry');
      schedule();
    };
    schedule();
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', onResize);
    addEventListener('pointermove', onPointer, { passive: true });
    mqM.addEventListener('change', onMq);
    document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', onResize);
      removeEventListener('pointermove', onPointer);
      mqM.removeEventListener('change', onMq);
    };
  }, [reduced]);

  const heroDraw = useMemo(() => makeHeroDraw(hero.current, reduced, ['BHAWESH', 'VERMA']), [reduced]);

  const goto = (sel: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const t = root.current?.querySelector(sel);
    if (t) window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 8, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <EngCtx.Provider value={eng}>
      <div className={`p-merge${flat ? ' flat' : ''}${reduced ? ' reduced' : ''}${mobile ? ' mobile' : ''}`} ref={root}>
        <header className="hd">
          <a className="hd-name" href="#/lab/merge" onClick={goto('.intro')}>{ME.name}</a>
          <div className="hd-ins" aria-hidden="true">
            <span className="dm cnt"><span className="cnt-n">01 / 05</span> <span className="cnt-s">Hello</span></span>
          </div>
          <nav className="hd-nav" aria-label="Site">
            <a href="#/work">Work</a>
            <a href="#/blog">Writing</a>
            <a href="#/lab/merge" onClick={goto('#contact')}>Contact</a>
          </nav>
          <p className="hd-line" aria-hidden="true">
            <span className="ln">line 0000 of 0000</span>
            <span className="dm pctw"><span className="pct">000</span>%</span>
          </p>
          <div className="ruler" aria-hidden="true"><div className="ruler-base" /><div className="ruler-fill" /></div>
        </header>

        <main>
          {/* 01: the flight through the typeset box, landing on the name in glyphs */}
          <section className="intro" data-sec>
            <div className="stage">
              <div className="tunnel">
                <div className="wall wl" aria-hidden="true">{walls.left.map((p, i) => <Poster key={i} {...p} />)}</div>
                <div className="wall wr" aria-hidden="true">{walls.right.map((p, i) => <Poster key={i} {...p} />)}</div>
                <div className="wall wt" aria-hidden="true">{walls.top.map((p, i) => <Poster key={i} {...p} />)}</div>
                <div className="wall wb" aria-hidden="true">{walls.bottom.map((p, i) => <Poster key={i} {...p} />)}</div>
                <div className="panel" aria-hidden="true">
                  <p className="panel-name"><span>{up(ME.first)}</span> <span>VERMA</span></p>
                </div>
              </div>
              <div className={`hero${reduced ? ' live' : ''}`}>
                <h1 className="sr-only">{ME.name}</h1>
                <div className="hero-fig">
                  {plain ? (
                    <p className="plain-name" aria-hidden="true">BHAWESH<br />VERMA</p>
                  ) : (
                    <GlyphPlate
                      className="gh"
                      reduced={reduced}
                      draw={heroDraw}
                      fps={fps}
                      blue
                      ramp={NAME_RAMP}
                      ramp2={WAVE_RAMP}
                      terrain={() => {
                        const s = hero.current;
                        s.px += ((reduced ? 0 : (s.x - 0.5) * 36) - s.px) * 0.1;
                        s.py = reduced ? 0 : -Math.min(scrollY, 900) * 0.06;
                        return [s.px, s.py, Math.min(1, s.energy)];
                      }}
                      cell={(w) => (w < 760 ? 4.5 : 7)}
                      radius={(w) => (w < 760 ? 100 : 160)}
                      onMove={(s, x) => {
                        const st = hero.current;
                        st.energy = Math.min(1, st.energy + s * 0.05);
                        st.x = x;
                        if (heroPlate.current && st.energy > 0.02) heroPlate.current.o.animated = true;
                      }}
                      onLens={setHeroLens}
                      onPlate={(p) => (heroPlate.current = p)}
                    />
                  )}
                </div>
                <p className="hero-cap" aria-hidden="true">
                  fig. 0 {ME.name}, speech waveform{' '}
                  <span className={heroLens ? 'on' : ''}>{reduced ? 'static' : heroLens ? 'lens on, waveform follows you' : touch ? 'touch to resolve' : 'point to resolve'}</span>
                </p>
                <div className="hero-cols">
                  <Decode as="p" className="hero-line" text={ME.line} reduced={reduced} armed={landed} delay={350} />
                  <div className="hero-side">
                    <p>{ME.sub}</p>
                    <p className="hero-role">{ME.role}. {ME.place}.</p>
                    <div className="hero-cta">
                      <a className="tbtn solid" href="#/lab/merge" onClick={goto('.strip')}>See the work</a>
                      <a className="tbtn" href="#/lab/merge" onClick={goto('#contact')}>Write to me</a>
                    </div>
                  </div>
                </div>
              </div>
              <div className="cap" aria-hidden="true">
                <span>{ME.line}</span>
                <i className="dm">Scroll to fly in</i>
              </div>
            </div>
          </section>

          {/* 02: the path: dated log lines, width-morphing place names, the time plate */}
          <section className="path" data-sec id="path">
            <h2 className="sec-h"><Decode text="The path, in order." reduced={reduced} /></h2>
            <p className="legend">each # is two months, nov 2021 to now</p>
            <TimelinePlate reduced={reduced} />
            {CHAPTERS.map((c, i) => <ChapterBlock key={c.id} c={c} i={i} reduced={reduced} />)}
          </section>

          {/* 03: curved strip of ASCII plates that resolve into the real media, then the plain list */}
          <section className="work" data-sec id="work">
            <div className="strip">
              <div className="strip-stage">
                <div className="strip-head">
                  <h2 className="sec-h"><Decode text="Things I made, and where to try them." reduced={reduced} /></h2>
                  <p className="hint">
                    <span className="h-d">Scroll to turn the strip. Point at a card to resolve it.</span>
                    <span className="h-m">Swipe the strip. Touch a card to resolve it.</span> The full list is just below.
                  </p>
                </div>
                <div className="ring" aria-hidden="true">
                  {WORK.map((w, i) => <StripCard key={w.slug} p={w} i={i} reduced={reduced} phone={mobile} />)}
                </div>
                <p className="strip-no dm" aria-hidden="true"><span className="sn-i">01 / 08</span> <span className="sn-n">{WORK[0].name}</span></p>
              </div>
            </div>

            <ol className="list" aria-label="All projects">
              {WORK.map((w, i) => (
                <li className="row" key={w.slug}>
                  <span className="r-i dm" aria-hidden="true">{pad(i + 1)}</span>
                  <div className="r-main">
                    <h3 className="r-name">{w.name}</h3>
                    <p className="r-line">{w.line}</p>
                    <p className="r-stack">{w.stack.join(', ')}. {w.year}.</p>
                    <p className="r-links">
                      {w.link && <a href={w.link.url} target="_blank" rel="noreferrer">{w.link.label}</a>}
                      {w.page && <a href={`#${w.page}`}>Case study</a>}
                      {w.repo && <a href={w.repo} target="_blank" rel="noreferrer">Source on GitHub</a>}
                    </p>
                  </div>
                  {w.fact && <p className="r-fact"><b>{w.fact[0]}</b><span>{w.fact[1]}</span></p>}
                </li>
              ))}
            </ol>
            <p className="all"><a href="#/work">All work</a></p>
          </section>

          {/* 04: writing, as printed rows */}
          <section className="writing" data-sec id="writing">
            <h2 className="sec-h"><Decode text="Writing" reduced={reduced} /></h2>
            <ul className="posts">
              {POSTS_LIST.map((po) => (
                <li key={po.slug}>
                  <span className="pd">{po.displayDate}</span>
                  <span className="pt">
                    <a href={`#/post/${po.slug}`}>{po.title}</a>
                    {po.summary && <span className="ps">{po.summary}</span>}
                  </span>
                  <span className="pr">{po.read}</span>
                </li>
              ))}
            </ul>
            <p className="all"><a href="#/blog">All writing</a></p>
          </section>

          {/* 05: contact, the last printed line, the email large */}
          <section className="contact" data-sec id="contact">
            <h2 className="sec-h"><Decode text="Contact" reduced={reduced} /></h2>
            <Decode as="p" className="c-lead" text={ME.contactLine} reduced={reduced} />
            <ul className="socials">
              {ME.socials.map((s) => (
                <li key={s.key}>
                  <span className="sk">{s.label.toLowerCase()}</span>
                  <a href={s.url} target="_blank" rel="noreferrer">{s.url.replace(/^https?:\/\//, '')}</a>
                </li>
              ))}
              <li>
                <span className="sk">resume</span>
                <a href={ME.resume} target="_blank" rel="noreferrer">Download PDF</a>
              </li>
            </ul>
            <p className="endline">end of job, 5 pages printed {date}</p>
            <p className="mail">
              <span className="sk">mail</span>
              <a className="c-mail" href={`mailto:${ME.email}`}>{ME.email}</a>
            </p>
          </section>
        </main>

        <footer className="foot">
          <span>{ME.name}. {ME.role}. {ME.place}.</span>
          <span className="dm">{date.slice(0, 4)}</span>
        </footer>
      </div>
    </EngCtx.Provider>
  );
}
