import { useCallback, useEffect, useRef, useState } from 'react';
import { CHAPTERS, ME, POSTS_LIST, WORK, type Chapter, type LabProject } from '../content';
import { acquire, release, FONT, type Engine, type Plate, type DrawFn } from './engine';
import './ascii.css';

const PAPER = '#f4f6f9';
const INK = '#11151c';
const BLUE = '#1b3fd8';
const PAGES = 5;
const NOW_MONTH = 61;
const WORDS = ['BHAWESH', 'PATH', 'WORK', 'WRITING', 'CONTACT'];
const SECTIONS = [
  { id: 'top', label: 'cover' },
  { id: 'path', label: 'the path' },
  { id: 'work', label: 'work' },
  { id: 'writing', label: 'writing' },
  { id: 'contact', label: 'contact' },
];

const today = () => {
  const d = new Date();
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};

function useReduced() {
  const [r] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  return r;
}

function useEngine() {
  const [eng, setEng] = useState<Engine | null>(null);
  useEffect(() => {
    const e = acquire();
    setEng(e);
    return () => release();
  }, []);
  return eng;
}

const letters = (s: string) => [...new Set([...s.replace(/\s/g, '')])].join('') + [...new Set([...s.replace(/\s/g, '').toUpperCase()])].join('');
const NAME_RAMP = letters('BHAWESHVERMA');
const WAVE_RAMP = '.,-~_^=*';

/* ---------- decode reveal ---------- */

const SCR = '#%&@*+=<>?/\\|{}[]$';
function scramble(text: string, settled: number) {
  let s = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    s += ch === ' ' || i < settled ? ch : SCR[Math.floor(Math.random() * SCR.length)];
  }
  return s;
}

function Decode({ text, reduced, as: Tag = 'span', delay = 0, className }: { text: string; reduced: boolean; as?: 'span' | 'h2' | 'h3' | 'p'; delay?: number; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(() => (reduced ? text : scramble(text, 0)));
  useEffect(() => {
    if (reduced || !ref.current) return;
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
            setShown(k >= 1 ? text : scramble(text, Math.floor(k * text.length * 1.15)));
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
  }, [reduced, text, delay]);
  const El = Tag as 'span';
  return (
    <El ref={ref as React.RefObject<HTMLSpanElement>} className={className} aria-label={text}>
      <span aria-hidden="true">{shown}</span>
    </El>
  );
}

/* ---------- source drawings ---------- */

function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, maxW: number) {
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

interface HeroState {
  energy: number;
  x: number;
  px: number;
  py: number;
}

function makeHeroDraw(state: HeroState, reduced: boolean): DrawFn {
  return (ctx, w, h, t, plate) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    const stacked = w / plate.dpr < 760;
    const lines = stacked ? ['BHAWESH', 'VERMA'] : ['BHAWESH VERMA'];
    const longest = lines.reduce((a, b) => (b.length > a.length ? b : a));
    const band = h * (stacked ? 0.7 : 0.7);
    let size = fitText(ctx, longest, 700, w * (stacked ? 0.86 : 0.97));
    // glyph cells are taller than wide, so the name is stretched to fill its band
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

    // speech waveform: bars on the cell pitch, breath plus pointer energy
    const dt = reduced ? 0 : plate.dt;
    state.energy *= Math.exp(-dt * 2.4);
    const e = reduced ? 0 : Math.min(1, state.energy);
    const tt = reduced ? 1.3 : t;
    const pitchPx = plate.cellPx * (stacked ? 2 : 1);
    const n = Math.floor(w / pitchPx);
    const cy = h * 0.855;
    const maxH = h * (stacked ? 0.15 : 0.13);
    const breath = 0.5 + 0.5 * Math.sin(tt * 0.8);
    ctx.fillStyle = BLUE;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const base = 0.5 + 0.5 * Math.sin(x * 7.3 + tt * 0.9) * Math.sin(x * 3.1 - tt * 0.5);
      const jit = vnoise(i * 0.55 + tt * (1.5 + e * 9));
      const near = Math.exp(-Math.pow((x - state.x) * 3.2, 2));
      const amp = (0.12 + 0.05 * breath) * (stacked ? 1.8 : 1) * (0.35 + base) + e * (0.25 + 0.75 * jit) * (0.35 + 0.65 * near);
      const bh = Math.max(pitchPx * 0.7, Math.min(1, amp) * maxH * 2);
      ctx.fillRect(i * pitchPx + pitchPx * 0.2, cy - bh / 2, pitchPx * 0.6, bh);
    }
  };
}

function makeTextDraw(text: string): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#e3e7ed');
    g.addColorStop(1, PAPER);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const size = Math.min(fitText(ctx, text, 700, w * 0.86), h * 0.62);
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = size * 0.03;
    ctx.textBaseline = 'alphabetic';
    const tw = ctx.measureText(text).width;
    const x = (w - tw) / 2;
    const y = h / 2 + size * 0.3;
    ctx.fillText(text, x, y);
    ctx.strokeText(text, x, y);
  };
}

function makeTimelineDraw(): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    const m = w * 0.06;
    const span = w - m * 2;
    const fs = Math.min(h * 0.11, fitText(ctx, 'USEReady', 700, span * 0.6));
    CHAPTERS.forEach((c, k) => {
      const y = h * 0.05 + k * (h * 0.3);
      const x0 = m + (c.start / NOW_MONTH) * span;
      const x1 = m + ((c.end ?? NOW_MONTH) / NOW_MONTH) * span;
      ctx.fillStyle = INK;
      ctx.font = `700 ${fs}px ${FONT}`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(c.where, Math.min(x0, w - m - ctx.measureText(c.where).width), y + fs);
      ctx.fillStyle = BLUE;
      ctx.fillRect(x0, y + fs * 1.4, Math.max(x1 - x0, 4), h * 0.13);
    });
    ctx.fillStyle = INK;
    ctx.fillRect(m, h * 0.9 - fs * 0.2, span, Math.max(3, h * 0.008));
    ctx.font = `600 ${fs * 0.8}px ${FONT}`;
    const yb = h * 0.99;
    ctx.fillText('2021', m, yb);
    const nw = ctx.measureText('now').width;
    ctx.fillText('now', w - m - nw, yb);
  };
}

function TimelinePlate({ reduced }: { reduced: boolean }) {
  const [lens, setLens] = useState(false);
  const draw = useRef(makeTimelineDraw()).current;
  return (
    <figure className="time-fig">
      <GlyphPlate
        className="plate time-plate"
        reduced={reduced}
        draw={draw}
        cell={(w) => (w < 420 ? 5 : 6)}
        radius={(w) => Math.max(70, w * 0.22)}
        printMs={900}
        blue
        ramp={letters('USEReady Terawe Sanas AI')}
        ramp2={letters('USEReady Terawe Sanas AI')}
        onLens={setLens}
      />
      <figcaption>
        fig. 1 the three jobs on one time axis <span className={lens ? 'on' : ''}>{reduced ? 'static' : lens ? 'lens on' : 'point to resolve'}</span>
      </figcaption>
    </figure>
  );
}

/* ---------- plates ---------- */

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
  const eng = useEngine();
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    if (!eng || !ref.current) return;
    const p = latest.current;
    const plate = eng.add({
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
      onMove: (s, x) => latest.current.onMove?.(s, x),
      onLens: (on) => latest.current.onLens?.(on),
    });
    p.onPlate?.(plate);
    return () => {
      p.onPlate?.(null);
      eng.remove(plate);
    };
  }, [eng]);
  return <canvas ref={ref} className={props.className} aria-hidden="true" />;
}

/* ---------- typed lines ---------- */

function useTypedOnce(total: number, reduced: boolean, ref: React.RefObject<Element | null>) {
  const [n, setN] = useState(reduced ? total : 0);
  const started = useRef(false);
  useEffect(() => {
    if (reduced || !ref.current) return;
    let raf = 0;
    const el = ref.current;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || started.current) return;
        started.current = true;
        io.disconnect();
        const t0 = performance.now();
        const tick = (now: number) => {
          const k = Math.min(total, Math.floor(((now - t0) / 1000) * 130));
          setN(k);
          if (k < total) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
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

function ChapterLog({ c, reduced }: { c: Chapter; reduced: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const segs = [c.when, c.where, c.title, c.text];
  const total = segs.reduce((a, s) => a + s.length, 0);
  const n = useTypedOnce(total, reduced, ref);
  let off = 0;
  const at = segs.map((s) => {
    const o = off;
    off += s.length;
    return o;
  });
  return (
    <article ref={ref} className="chap">
      <p className="chap-when">
        <span className="sr">{c.when}</span>
        <Typed text={c.when} from={at[0]} n={n} />
      </p>
      <div className="chap-body">
        <h3>
          <span className="sr">{c.where}</span>
          <Typed text={c.where} from={at[1]} n={n} />
        </h3>
        <p className="chap-title">
          <span className="sr">{c.title}</span>
          <Typed text={c.title} from={at[2]} n={n} />
        </p>
        <p className="chap-text">
          <span className="sr">{c.text}</span>
          <Typed text={c.text} from={at[3]} n={n} />
        </p>
        <p className="chap-bar" aria-hidden="true" style={{ opacity: n >= total ? 1 : 0.0 }}>
          {spanBar(c)}
        </p>
      </div>
    </article>
  );
}

/* ---------- projects ---------- */

function Project({ p, i, reduced }: { p: LabProject; i: number; reduced: boolean }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const plateRef = useRef<Plate | null>(null);
  const invert = useRef(false);
  const levels = useRef<[number, number, number]>([0.04, 0.87, 1]);
  const measured = useRef(false);
  const [loaded, setLoaded] = useState(!p.media);
  const [lens, setLens] = useState(false);
  const textSource = p.fact ? p.fact[0] : p.name;

  const draw = useCallback<DrawFn>(
    (ctx, w, h, t, plate) => {
      const img = imgRef.current;
      if (p.media && img) {
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, w, h);
        if (img.complete && img.naturalWidth) {
          const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
          const dw = img.naturalWidth * s;
          const dh = img.naturalHeight * s;
          ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
          if (!measured.current) {
            measured.current = true;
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
            invert.current = l / 144 < 0.45;
            const dk = ls.map((v) => (invert.current ? v : 1 - v)).sort((a, b) => a - b);
            const lo = dk[Math.floor(dk.length * 0.08)];
            const hi = Math.max(lo + 0.15, dk[Math.floor(dk.length * 0.97)]);
            levels.current = [lo, hi, 0.75];
          }
        }
        return;
      }
      textDraw(ctx, w, h, t, plate);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.media],
  );
  const textDraw = useRef(makeTextDraw(textSource)).current;

  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const file = p.media ? p.media.split('/').pop() : `typeset "${textSource}"`;

  return (
    <article className="proj">
      <div className="proj-text">
        <h3>
          <Decode text={p.name} reduced={reduced} /> <span className="yr">{p.year}</span>
        </h3>
        <p className="proj-line">{p.line}</p>
        {p.fact && (
          <p className="proj-fact">
            <b>{p.fact[0]}</b> <span>{p.fact[1]}</span>
          </p>
        )}
        <p className="proj-stack">{p.stack.join(', ')}</p>
        <p className="proj-links">
          {p.link && (
            <a href={p.link.url} target="_blank" rel="noreferrer">
              {p.link.label}
            </a>
          )}
          {p.page && <a href={`#${p.page}`}>Case study</a>}
          {p.repo && (
            <a href={p.repo} target="_blank" rel="noreferrer">
              Source
            </a>
          )}
        </p>
      </div>
      <figure className="proj-fig">
        <GlyphPlate
          className="plate"
          reduced={reduced}
          draw={draw}
          animated={!!p.media}
          fps={18}
          invert={() => invert.current}
          levels={() => levels.current}
          ramp={letters(p.name)}
          cell={(w) => (p.media ? (w < 420 ? 7 : 8.5) : w < 420 ? 5.5 : 7)}
          radius={(w) => Math.max(70, Math.min(120, w * 0.2))}
          printMs={900}
          onLens={setLens}
          onPlate={(pl) => (plateRef.current = pl)}
        />
        {p.media && (
          <img
            ref={imgRef}
            className="sr-img"
            src={p.media}
            alt={`${p.name}, screen recording`}
            onLoad={() => {
              setLoaded(true);
              plateRef.current?.markDirty();
            }}
          />
        )}
        <figcaption>
          fig. {i + 1} {file}{' '}
          <span className={lens ? 'on' : ''}>
            {!loaded ? 'loading ...' : reduced ? 'static' : lens ? 'lens on' : touch ? 'touch to resolve' : 'point to resolve'}
          </span>
        </figcaption>
      </figure>
    </article>
  );
}

/* ---------- page ---------- */

function BootLog({ reduced }: { reduced: boolean }) {
  const eng = useEngine();
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    if (!eng) return;
    const sync = () => setLines(eng.lines);
    sync();
    return eng.subscribe(sync);
  }, [eng]);
  return (
    <div className="boot" role="status">
      <p className="dim">printer</p>
      {lines.length === 0 && !reduced && <p className="dim">loading glyph atlas ...</p>}
      {lines.map((l) => (
        <p key={l}>
          {l.split(' ok')[0]}
          {l.endsWith(' ok') && <span className="ok"> ok</span>}
        </p>
      ))}
    </div>
  );
}

export default function AsciiPrototype() {
  const reduced = useReduced();
  const rootRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const hero = useRef<HeroState>({ energy: 0, x: 0.5, px: 0, py: 0 });
  const heroPlate = useRef<Plate | null>(null);
  const [heroLens, setHeroLens] = useState(false);
  const eng = useEngine();
  const [plain, setPlain] = useState(false);
  const date = today();
  const touch = matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    document.documentElement.classList.add('ascii-on');
    const f = document.createElement('link');
    f.rel = 'stylesheet';
    f.href = 'https://fonts.googleapis.com/css2?family=Red+Hat+Mono:wght@400;500;600;700&display=swap';
    document.head.appendChild(f);
    return () => {
      document.documentElement.classList.remove('ascii-on');
      f.remove();
    };
  }, []);

  useEffect(() => {
    if (!eng) return;
    const sync = () => setPlain(eng.failed);
    sync();
    return eng.subscribe(sync);
  }, [eng]);

  // status line: current section and printed line number
  useEffect(() => {
    let raf = 0;
    let lastY = scrollY;
    const update = () => {
      raf = 0;
      let cur = 0;
      SECTIONS.forEach((s, i) => {
        const el = document.getElementById(`a-${s.id}`);
        if (el && el.getBoundingClientRect().top < innerHeight * 0.45) cur = i;
      });
      if (statusRef.current) statusRef.current.textContent = `page ${cur + 1} of ${PAGES}  ${SECTIONS[cur].label}`;
      if (wordRef.current && wordRef.current.textContent !== WORDS[cur]) wordRef.current.textContent = WORDS[cur];
      const lh = 24;
      const total = Math.round(document.documentElement.scrollHeight / lh);
      const line = Math.min(total, Math.round((scrollY + innerHeight * 0.5) / lh));
      if (lineRef.current) lineRef.current.textContent = `line ${String(line).padStart(4, '0')} of ${String(total).padStart(4, '0')}`;
    };
    const onScroll = () => {
      const d = Math.abs(scrollY - lastY);
      lastY = scrollY;
      if (!reduced && scrollY < innerHeight) {
        hero.current.energy = Math.min(0.7, hero.current.energy + d / 400);
        heroPlate.current?.markDirty();
      }
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const heroDraw = useRef(makeHeroDraw(hero.current, reduced)).current;

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById(`a-${id}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="p-ascii" ref={rootRef}>
      <div className="outline-word" aria-hidden="true" ref={wordRef} />
      <header className="top">
        <nav className="navline" aria-label="Primary">
          <a href="#/lab/ascii" onClick={go('top')} className="gbrand">
            bhawesh verma
          </a>
          <a href="#/work">work</a>
          <a href="#/blog">writing</a>
          <a href="#/lab/ascii" onClick={go('contact')}>
            contact
          </a>
        </nav>
        <p className="status" aria-hidden="true">
          <span className="st-key">status</span> <span ref={statusRef} className="st-now" /> <span ref={lineRef} className="st-line" />
        </p>
      </header>

      <main>
        <section id="a-top" className="cover">
          <p className="job">
            <span>job bhawesh-verma.portfolio</span>
            <span>printed {date}</span>
            <span>{PAGES} pages</span>
          </p>
          <h1 className="sr">{ME.name}</h1>
          {plain ? (
            <p className="plain-name" aria-hidden="true">
              BHAWESH
              <br />
              VERMA
            </p>
          ) : (
            <div className="hero-wrap">
              <GlyphPlate
                className="gh"
                reduced={reduced}
                draw={heroDraw}
                animated
                fps={30}
                blue
                ramp={NAME_RAMP}
                ramp2={WAVE_RAMP}
                terrain={() => {
                  const s = hero.current;
                  const tx = reduced ? 0 : (s.x - 0.5) * 36;
                  const ty = reduced ? 0 : -Math.min(scrollY, 900) * 0.06;
                  s.px += (tx - s.px) * 0.08;
                  s.py += (ty - s.py) * 0.08;
                  return [s.px, s.py, Math.min(1, s.energy)];
                }}
                cell={(w) => (w < 760 ? 4.5 : 7)}
                radius={(w) => (w < 760 ? 110 : 170)}
                printMs={1100}
                onMove={(s, x) => {
                  hero.current.energy = Math.min(1, hero.current.energy + s * 0.05);
                  hero.current.x = x;
                }}
                onLens={setHeroLens}
                onPlate={(p) => (heroPlate.current = p)}
              />
              <p className="hero-cap">
                fig. 0 {ME.name}, speech waveform{' '}
                <span className={heroLens ? 'on' : ''}>
                  {reduced ? 'static' : heroLens ? 'lens on, waveform follows you' : touch ? 'touch to resolve' : 'point to resolve'}
                </span>
              </p>
            </div>
          )}
          <div className="cover-grid">
            <div>
              <p className="glead"><Decode text={ME.line} reduced={reduced} delay={500} /></p>
              <p className="sub">{ME.sub}</p>
              <p className="where">
                {ME.role}, {ME.place}
              </p>
            </div>
            <BootLog reduced={reduced} />
          </div>
        </section>

        <section className="hold" aria-label="Interlude">
          <div className="hold-in">
            <p className="hold-line">
              <Decode text="Everything below, in the order it happened." reduced={reduced} />
            </p>
          </div>
        </section>

        <section id="a-path" className="sec">
          <h2><Decode text="The path" reduced={reduced} /></h2>
          <p className="legend">each # is two months, nov 2021 to now</p>
          <div className="path-grid">
            <div>
              {CHAPTERS.map((c) => (
                <ChapterLog key={c.id} c={c} reduced={reduced} />
              ))}
            </div>
            <TimelinePlate reduced={reduced} />
          </div>
        </section>

        <section id="a-work" className="sec">
          <h2><Decode text="Work" reduced={reduced} /></h2>
          <p className="legend">{WORK.length} items, live and shipped first</p>
          {WORK.map((p, i) => (
            <Project key={p.slug} p={p} i={i} reduced={reduced} />
          ))}
          <p className="more">
            <a href="#/work">All work</a>
          </p>
        </section>

        <section id="a-writing" className="sec">
          <h2><Decode text="Writing" reduced={reduced} /></h2>
          <ul className="posts">
            {POSTS_LIST.map((p) => (
              <li key={p.slug}>
                <span className="pd">{p.displayDate}</span>
                <span className="pt">
                  <a href={`#/post/${p.slug}`}>{p.title}</a>
                  {p.summary && <span className="ps">{p.summary}</span>}
                </span>
                <span className="pr">{p.read}</span>
              </li>
            ))}
          </ul>
          <p className="more">
            <a href="#/blog">All writing</a>
          </p>
        </section>

        <section id="a-contact" className="sec gcontact">
          <h2><Decode text="Contact" reduced={reduced} /></h2>
          <p className="glead"><Decode text={ME.contactLine} reduced={reduced} /></p>
          <ul className="socials">
            {ME.socials.map((s) => (
              <li key={s.key}>
                <span className="sk">{s.label.toLowerCase()}</span>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.url.replace(/^https?:\/\//, '')}
                </a>
              </li>
            ))}
            <li>
              <span className="sk">resume</span>
              <a href={ME.resume} target="_blank" rel="noreferrer">
                Download PDF
              </a>
            </li>
          </ul>
          <p className="endline">
            end of job, {PAGES} pages printed {date}
          </p>
          <p className="mail">
            <span className="sk">mail</span>
            <a href={`mailto:${ME.email}`}>{ME.email}</a>
          </p>
        </section>
      </main>
      <footer className="foot">
        <p>{ME.name}, {ME.place}</p>
      </footer>
    </div>
  );
}
