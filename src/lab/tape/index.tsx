import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS, ME, POSTS_LIST, WORK, type LabProject } from '../content';
import { Cassette } from './Cassette';
import './tape.css';

/* TAPE: the site is a cassette release. Side A is work done for companies,
   Side B is what he built for himself. Scrolling plays the tape. */

const END_MONTH = 61; // Dec 2026, in months since Nov 2021
const CW = 560; // css width the cassette is authored at; scaled by transform
const R_MAX = 32;
const R_MIN = 15;

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

function span(months: number) {
  return `${Math.floor(months / 12)}y ${months % 12}m`;
}

interface Track {
  id: string;
  title: string;
  sub: string;
  time: string;
  timeLabel: string;
  text: string;
  project?: LabProject;
}

const SIDE_A: Track[] = [
  ...CHAPTERS.map((c) => {
    const m = (c.end ?? END_MONTH) - c.start;
    return {
      id: c.id,
      title: c.where,
      sub: c.title,
      time: span(m),
      timeLabel: `${c.when}, ${m} months`,
      text: c.text,
    };
  }),
  ...WORK.filter((w) => w.kind === 'work').map((w) => ({
    id: w.slug,
    title: w.name,
    sub: w.line,
    time: w.year,
    timeLabel: w.year,
    text: '',
    project: w,
  })),
];

const SIDE_B: Track[] = WORK.filter((w) => w.kind === 'own').map((w) => ({
  id: w.slug,
  title: w.name,
  sub: w.line,
  time: w.year,
  timeLabel: w.year,
  text: '',
  project: w,
}));

function barcodeBars(seed: string) {
  let h = 7;
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; i < 46; i++) {
    h = (h * 31 + seed.charCodeAt(i % seed.length) + i) % 9973;
    const w = 1 + (h % 3);
    if (i % 2 === 0) bars.push({ x, w });
    x += w + 1;
  }
  return { bars, width: x };
}

function Notes({ t }: { t: Track }) {
  const p = t.project;
  return (
    <div className="note-in">
      <div className="note-copy">
        {!p && <p className="note-text">{t.text}</p>}
        {p?.fact && (
          <p className="note-fact">
            <strong>{p.fact[0]}</strong>
            <span>{p.fact[1]}</span>
          </p>
        )}
        {p && <p className="note-stack">{p.stack.join(' / ')}</p>}
        {p && (p.link || p.repo || p.page) && (
          <p className="note-links">
            {p.link && (
              <a href={p.link.url} target="_blank" rel="noreferrer">{p.link.label}</a>
            )}
            {p.page && <a href={`#${p.page}`}>Case study</a>}
            {p.repo && (
              <a href={p.repo} target="_blank" rel="noreferrer">View the code</a>
            )}
          </p>
        )}
      </div>
      {p?.media && (
        <figure className="note-media">
          <img src={p.media} alt={`${p.name} screenshot`} loading="lazy" decoding="async" />
        </figure>
      )}
    </div>
  );
}

interface ListProps {
  tracks: Track[];
  open: (id: string) => boolean;
  playing: string | null;
  toggle: (id: string) => void;
  all: boolean;
}

function TrackList({ tracks, open, playing, toggle, all }: ListProps) {
  return (
    <ol className="tracks">
      {tracks.map((t, i) => {
        const isOpen = all || open(t.id);
        return (
          <li key={t.id} className={`trk${playing === t.id ? ' is-play' : ''}${isOpen ? ' is-open' : ''}`} data-trk={t.id}>
            <h3 className="trk-h">
              <button type="button" aria-expanded={isOpen} aria-controls={`n-${t.id}`} onClick={() => toggle(t.id)} disabled={all}>
                <span className="trk-no">{String(i + 1).padStart(2, '0')}</span>
                <span className="trk-ti">
                  <span className="trk-row">
                    <span className="trk-name">{t.title}</span>
                    <span className="trk-lead" aria-hidden="true" />
                    <span className="trk-du" title={t.timeLabel}>{t.time}</span>
                  </span>
                  <span className="trk-sub">{t.sub}</span>
                </span>
              </button>
            </h3>
            <div className="note" id={`n-${t.id}`}>
              <Notes t={t} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function Tape() {
  const rootRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<HTMLElement>(null);
  const contactRef = useRef<HTMLElement>(null);
  const cntRef = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [playing, setPlaying] = useState<string | null>(null);
  const [pinned, setPinned] = useState<Set<string>>(() => new Set());
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const isOpen = useCallback(
    (id: string) => pinned.has(id) || (playing === id && !dismissed.has(id)),
    [pinned, playing, dismissed],
  );
  const toggle = useCallback(
    (id: string) => {
      const was = pinned.has(id) || (playing === id && !dismissed.has(id));
      const flip = (s: Set<string>, add: boolean) => {
        const n = new Set(s);
        if (add) n.add(id);
        else n.delete(id);
        return n;
      };
      setPinned((s) => flip(s, !was));
      setDismissed((s) => flip(s, was));
      if (!was) {
        window.setTimeout(() => {
          const el = document.querySelector<HTMLElement>(`[data-trk="${id}"]`);
          if (!el) return;
          const r = el.getBoundingClientRect();
          const over = r.bottom - (innerHeight - 84);
          if (over > 0) scrollBy({ top: Math.min(over, Math.max(0, r.top - 70)), behavior: 'smooth' });
        }, 620);
      }
    },
    [pinned, playing, dismissed],
  );

  /* the one motion system: scroll position plays the tape */
  useEffect(() => {
    const root = rootRef.current!;
    const faces = Array.from(root.querySelectorAll<SVGSVGElement>('svg.cs')).map((svg) => ({
      kind: svg.dataset.side as 'a' | 'b',
      pl: svg.querySelector<SVGCircleElement>('[data-r=pl]')!,
      pr: svg.querySelector<SVGCircleElement>('[data-r=pr]')!,
      rl: svg.querySelector<SVGCircleElement>('[data-r=rl]')!,
      rr: svg.querySelector<SVGCircleElement>('[data-r=rr]')!,
      tape: svg.querySelector<SVGLineElement>('[data-r=tape]')!,
      hl: svg.querySelector<SVGGElement>('[data-r=hl] .cs-hub-spin')!,
      hr: svg.querySelector<SVGGElement>('[data-r=hr] .cs-hub-spin')!,
      angL: 0,
      angR: 0,
      lastP: -1,
    }));

    const paint = (f: (typeof faces)[number], p: number) => {
      const a = R_MAX * R_MAX;
      const b = R_MIN * R_MIN;
      const rl = Math.sqrt(lerp(a, b, p));
      const rr = Math.sqrt(lerp(b, a, p));
      f.pl.setAttribute('r', rl.toFixed(2));
      f.pr.setAttribute('r', rr.toFixed(2));
      f.rl.setAttribute('r', (rl * 0.72).toFixed(2));
      f.rr.setAttribute('r', (rr * 0.72).toFixed(2));
      f.tape.setAttribute('y1', (95 + rl).toFixed(2));
      f.tape.setAttribute('y2', (95 + rr).toFixed(2));
      return { rl, rr };
    };

    if (reduced) {
      faces.forEach((f) => paint(f, 0.5));
      return;
    }

    let raf = 0;
    let lastY = scrollY;
    let sv = 0;
    let slotTop = 0;
    let slotLeft = 0;
    let slotW = CW;
    let lastSide = '';
    let lastCnt = '';
    let lastPlay: string | null = null;
    let lastScrollForPlay = -1;
    let frame = 0;
    const digits = cntRef.current ? Array.from(cntRef.current.querySelectorAll('span')) : [];

    const measure = () => {
      const s = slotRef.current;
      if (!s) return;
      const r = s.getBoundingClientRect();
      slotTop = r.top + scrollY;
      slotLeft = r.left;
      slotW = r.width;
    };
    measure();

    const tick = () => {
      raf = requestAnimationFrame(tick);
      frame++;
      const y = scrollY;
      const vh = innerHeight;
      const vw = innerWidth;
      const vel = y - lastY;
      lastY = y;
      sv += (vel - sv) * 0.14;

      const fEl = flipRef.current;
      const cEl = contactRef.current;
      if (!fEl || !cEl) return;
      const fr = fEl.getBoundingClientRect();
      const cr = cEl.getBoundingClientRect();
      const yFlip = fr.top + y + fr.height / 2 - vh / 2;
      const yEnd = cr.top + y - vh * 0.6;
      const pA = clamp(y / Math.max(1, yFlip));
      const pB = clamp((y - yFlip) / Math.max(1, yEnd - yFlip));
      const doc = document.documentElement.scrollHeight - vh;
      const prog = clamp(y / Math.max(1, doc));

      // side and ink
      const side = y >= yEnd ? 'c' : y >= yFlip ? 'b' : 'a';
      if (side !== lastSide) {
        root.dataset.side = side;
        lastSide = side;
      }

      // counter 000 to 999
      const cnt = String(Math.round(prog * 999)).padStart(3, '0');
      if (cnt !== lastCnt) {
        lastCnt = cnt;
        digits.forEach((d, i) => (d.textContent = cnt[i]));
      }

      // cassette: from the hero slot to a dock in the corner
      const dock = dockRef.current;
      if (dock) {
        const dw = vw >= 1024 ? 150 : vw >= 760 ? 130 : 96;
        const dh = (dw * 254) / 400;
        const narrow = vw < 700;
        const t = narrow ? 0 : ease(clamp(y / (vh * 0.7)));
        const s0 = slotW / CW;
        const x = lerp(slotLeft, vw - dw - 20, t);
        const yy = narrow ? slotTop - y : lerp(slotTop, vh - dh - 76, t);
        const sc = lerp(s0, dw / CW, t);
        dock.style.transform = `translate3d(${x.toFixed(1)}px,${yy.toFixed(1)}px,0) scale(${sc.toFixed(4)})`;
        dock.style.setProperty('--inv', (1 / sc).toFixed(3));
        dock.style.setProperty('--fx', `${(vw / 2 - (x + (dw / 2))).toFixed(0)}px`);
        dock.style.setProperty('--fy', `${(vh / 2 - 40 - (yy + dh / 2)).toFixed(0)}px`);
        dock.dataset.flip = side === 'a' ? 'a' : 'b';
        dock.style.opacity = side === 'c' ? '0' : '1';
      }

      // spools wind, reels turn with scroll velocity
      for (const f of faces) {
        const p = f.kind === 'a' ? pA : pB;
        const { rl, rr } = paint(f, p);
        const base = 0.35 + Math.min(Math.abs(sv), 40) * 0.5;
        const dir = Math.abs(sv) > 0.3 ? Math.sign(sv) : 1;
        f.angL += dir * base * (R_MAX / rl) * 0.9;
        f.angR += dir * base * (R_MAX / rr) * 0.9;
        f.hl.style.transform = `rotate(${(-f.angL).toFixed(1)}deg)`;
        f.hr.style.transform = `rotate(${(-f.angR).toFixed(1)}deg)`;
      }

      // play head: the track under the middle of the screen opens its notes
      if (y !== lastScrollForPlay || frame % 20 === 0) {
        lastScrollForPlay = y;
        const mid = vh * 0.4;
        let hit: string | null = null;
        root.querySelectorAll<HTMLElement>('.trk').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.top <= mid && r.bottom > mid) hit = el.dataset.trk ?? null;
        });
        if (hit !== lastPlay) {
          lastPlay = hit;
          setPlaying(hit);
        }
      }
    };

    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };
    const onResize = () => measure();
    raf = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', onVis);
    addEventListener('resize', onResize);
    addEventListener('load', onResize);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      removeEventListener('resize', onResize);
      removeEventListener('load', onResize);
    };
  }, [reduced]);

  const goContact = (e: React.MouseEvent) => {
    e.preventDefault();
    contactRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };
  const goSide = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  const bc = useMemo(() => barcodeBars(ME.email), []);
  const cassProps = { name: ME.name, sub: ME.role, place: ME.place };

  return (
    <div className="p-tape" ref={rootRef} data-side="a" data-reduced={reduced ? 'true' : undefined}>
      <header className="tp-nav">
        <a className="tp-brand" href="#/lab/tape" onClick={(e) => { e.preventDefault(); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); }}>
          {ME.name}
        </a>
        <nav aria-label="Main">
          <a href="#/work">Work</a>
          <a href="#/blog">Writing</a>
          <a href="#contact" onClick={goContact}>Contact</a>
        </nav>
      </header>

      {!reduced && (
        <>
          <div className="tp-dock" ref={dockRef} aria-hidden="true" data-flip="a">
            <div className="tp-cass">
              <div className="tp-cass-in">
                <div className="tp-face tp-face-a" style={{ ['--c' as string]: 'var(--a)' }}>
                  <Cassette side="a" {...cassProps} />
                </div>
                <div className="tp-face tp-face-b" style={{ ['--c' as string]: 'var(--b)' }}>
                  <Cassette side="b" {...cassProps} />
                </div>
              </div>
            </div>
          </div>
          <div className="tp-counter" ref={cntRef} aria-hidden="true">
            <span>0</span>
            <span>0</span>
            <span>0</span>
          </div>
        </>
      )}

      <main>
        <section className="tp-hero" aria-labelledby="tp-name">
          <div className="tp-slot-wrap">
            {reduced ? (
              <div className="tp-still" aria-hidden="true">
                <div style={{ ['--c' as string]: 'var(--a)' }}><Cassette side="a" {...cassProps} /></div>
                <div style={{ ['--c' as string]: 'var(--b)' }}><Cassette side="b" {...cassProps} /></div>
              </div>
            ) : (
              <div className="tp-slot" ref={slotRef} aria-hidden="true" />
            )}
          </div>
          <div className="tp-card">
            <h1 id="tp-name" className="tp-stripe"><span>{ME.name}</span></h1>
            <p className="tp-line">{ME.line}</p>
            <p className="tp-sub">{ME.sub}</p>
            <p className="tp-meta">{ME.role}, {ME.place}</p>
            <p className="tp-play">
              <a href="#side-a" onClick={goSide('side-a')}>Press play</a>
              <span>Scroll to play the tape.</span>
            </p>
          </div>
        </section>

        <section className="tp-side" id="side-a" aria-labelledby="h-a">
          <div className="tp-wrap">
            <h2 id="h-a" className="tp-stripe tp-stripe-h"><span>Side A</span><small>Work I did for companies</small></h2>
            <TrackList tracks={SIDE_A} open={isOpen} playing={playing} toggle={toggle} all={reduced} />
          </div>
        </section>

        <section className="tp-flip" ref={flipRef} aria-hidden="true">
          <p>Flip the tape</p>
        </section>

        <section className="tp-side" id="side-b" aria-labelledby="h-b">
          <div className="tp-wrap">
            <h2 id="h-b" className="tp-stripe tp-stripe-h"><span>Side B</span><small>Products I built for myself</small></h2>
            <TrackList tracks={SIDE_B} open={isOpen} playing={playing} toggle={toggle} all={reduced} />
          </div>
        </section>

        <section className="tp-side tp-liner" id="writing" aria-labelledby="h-w">
          <div className="tp-wrap">
            <h2 id="h-w" className="tp-stripe tp-stripe-h"><span>Liner notes</span><small>Things I have written</small></h2>
            <ol className="tracks tracks-posts">
              {POSTS_LIST.map((post, i) => (
                <li key={post.slug} className="trk trk-post">
                  <h3 className="trk-h">
                    <a href={`#/post/${post.slug}`}>
                      <span className="trk-no">B{i + 1}</span>
                      <span className="trk-ti">
                        <span className="trk-row">
                          <span className="trk-name">{post.title}</span>
                          <span className="trk-lead" aria-hidden="true" />
                          <span className="trk-du" title={post.displayDate}>{post.read}</span>
                        </span>
                        {post.summary && <span className="trk-sub">{post.summary}</span>}
                      </span>
                    </a>
                  </h3>
                </li>
              ))}
            </ol>
            <p className="tp-all"><a href="#/blog">All the writing</a></p>
          </div>
        </section>

        <section className="tp-back" id="contact" ref={contactRef} aria-labelledby="h-c">
          <div className="tp-wrap">
            <h2 id="h-c" className="tp-c-title">{ME.contactLine}</h2>
            <a className="tp-mail" href={`mailto:${ME.email}`}>{ME.email}</a>
            <ul className="tp-c-list">
              <li><a href={`mailto:${ME.email}`}><span>Email</span><i aria-hidden="true" /><b>{ME.email}</b></a></li>
              {ME.socials.map((s) => (
                <li key={s.key}>
                  <a href={s.url} target="_blank" rel="noreferrer"><span>{s.label}</span><i aria-hidden="true" /><b>{s.url.replace(/^https?:\/\//, '')}</b></a>
                </li>
              ))}
              <li><a href={ME.resume} target="_blank" rel="noreferrer"><span>Résumé</span><i aria-hidden="true" /><b>PDF</b></a></li>
            </ul>
            <footer className="tp-foot">
              <svg viewBox={`0 0 ${bc.width} 40`} width={bc.width * 1.6} height="64" aria-hidden="true" focusable="false">
                {bc.bars.map((b, i) => <rect key={i} x={b.x} y="0" width={b.w} height="40" />)}
              </svg>
              <p>{ME.name}. {ME.place}. 2026.</p>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
