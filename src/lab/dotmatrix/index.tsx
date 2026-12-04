import { useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS, ME, POSTS_LIST, WORK, type LabProject } from '../content';
import { Board, useReduced, type Frame } from './Board';
import './dotmatrix.css';

const NAV_H = 56;

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: innerWidth, h: innerHeight }));
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setVp({ w: innerWidth, h: innerHeight }));
    };
    addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', on);
    };
  }, []);
  return { ...vp, mobile: vp.w < 640 };
}

/** progress 0..1 of a tall track through its sticky range */
function useTrackProgress(ref: React.RefObject<HTMLElement>, on: boolean, onChange: (p: number) => void) {
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const calc = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const rc = el.getBoundingClientRect();
      const span = rc.height - innerHeight;
      cb.current(span > 0 ? Math.max(0, Math.min(1, -rc.top / span)) : 0);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(calc);
    };
    calc();
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', kick);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('scroll', kick);
      removeEventListener('resize', kick);
    };
  }, [on, ref]);
}

const goto = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
};

function statusOf(w: LabProject): string {
  if (w.link) return /demo/i.test(w.link.label) ? 'Demo' : 'Live';
  if (w.repo) return 'Open source';
  if (w.page) return 'Case study';
  return 'At work';
}

/* ---------------------------------------------------------------- nav */
function Nav({ mobile }: { mobile: boolean }) {
  const brand: Frame[] = useMemo(() => [[{ t: mobile ? ME.first : ME.name }]], [mobile]);
  return (
    <header className="dm-nav">
      <a href="#/" className="dm-brand" aria-label={`${ME.name}, home`}>
        <Board frames={brand} auto pitch={mobile ? 2.8 : 3} padX={0} padY={0} lift={false} />
      </a>
      <nav aria-label="Primary">
        <a href="#/work">Work</a>
        <a href="#/blog">Writing</a>
        <a href="#/lab/dotmatrix" onClick={goto('dm-contact')}>
          Contact
        </a>
      </nav>
    </header>
  );
}

/* --------------------------------------------------------------- hero */
function Hero({ vp, reduced }: { vp: ReturnType<typeof useViewport>; reduced: boolean }) {
  const track = useRef<HTMLElement>(null);
  const [idx, setIdx] = useState(0);
  const [on, setOn] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setOn(true), reduced ? 0 : 500);
    return () => clearTimeout(t);
  }, [reduced]);

  useTrackProgress(track, !reduced, (p) => {
    const s = p < 0.3 ? 0 : p < 0.65 ? 1 : 2;
    if (s !== last.current) {
      last.current = s;
      setIdx(s);
    }
  });

  const frames = useMemo<Frame[]>(() => {
    const words = ME.name.split(' ');
    const first = ME.line.split(':')[0];
    return [
      words.map((t, i) => ({ t, s: 2, gap: i === words.length - 1 ? 0 : 3 })),
      [{ t: first }],
      [{ t: 'Voice AI.\nMac apps.\nAI tools.\nBackends.' }],
    ];
  }, []);

  const maxH = Math.max(260, vp.h - NAV_H - 56 - (vp.mobile ? 320 : 330));
  const next = () => {
    last.current = -1;
    setIdx((i) => (i + 1) % frames.length);
  };

  return (
    <section ref={track} className="dm-hero" style={{ height: reduced ? 'auto' : '200vh' }}>
      <div className="dm-hero-stick">
        <h1 className="dm-sr">
          {ME.name}. {ME.line}
        </h1>
        <button type="button" className="dm-board-btn" onClick={next} aria-label="Show the next message on the board">
          <Board frames={frames} index={idx} cols={vp.mobile ? 62 : 84} maxH={maxH} padX={2} padY={1} active={on} reveal={false} />
        </button>
        <p className="dm-hint">{reduced ? '' : 'Tap the board, or keep scrolling, to read on.'}</p>
        <div className="dm-hero-text">
          <p className="dm-lead">{ME.line}</p>
          <p className="dm-sub">
            {ME.sub} {ME.place}.
          </p>
          <p className="dm-ctas">
            <a className="dm-btn" href="#/lab/dotmatrix" onClick={goto('dm-work')}>
              See what I built
            </a>
            <a className="dm-btn is-quiet" href="#/lab/dotmatrix" onClick={goto('dm-contact')}>
              Write to me
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- path */
function Path({ vp, reduced }: { vp: ReturnType<typeof useViewport>; reduced: boolean }) {
  const track = useRef<HTMLElement>(null);
  const [idx, setIdx] = useState(0);
  const frames = useMemo<Frame[]>(
    () => CHAPTERS.map((c) => [{ t: c.where, s: 2, gap: 3 }, { t: c.when, gap: 3 }, { t: c.title }]),
    [],
  );
  useTrackProgress(track, !reduced, (p) => setIdx(Math.min(CHAPTERS.length - 1, Math.floor(p * CHAPTERS.length))));
  const cols = vp.mobile ? 66 : 100;
  const maxH = Math.max(240, vp.h - NAV_H - 56 - 230);

  const jump = (i: number) => {
    const el = track.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    const span = el.offsetHeight - innerHeight;
    scrollTo({ top: top + (span * (i + 0.5)) / CHAPTERS.length, behavior: 'smooth' });
  };

  if (reduced) {
    return (
      <section className="dm-path" id="dm-path" aria-labelledby="dm-path-h">
        <h2 id="dm-path-h" className="dm-sr">
          Where I have worked
        </h2>
        {CHAPTERS.map((c, i) => (
          <article key={c.id} className="dm-path-still">
            <Board frames={[frames[i]]} cols={cols} padX={2} padY={2} reveal={false} />
            <p className="dm-path-text">{c.text}</p>
          </article>
        ))}
      </section>
    );
  }

  return (
    <section ref={track} className="dm-path" id="dm-path" aria-labelledby="dm-path-h" style={{ height: '300vh' }}>
      <div className="dm-path-stick">
        <h2 id="dm-path-h" className="dm-sr">
          Where I have worked
        </h2>
        <Board frames={frames} index={idx} cols={cols} maxH={maxH} padX={2} padY={2} />
        <div className="dm-path-texts">
          {CHAPTERS.map((c, i) => (
            <p key={c.id} className="dm-path-text" data-on={i === idx} aria-hidden={i !== idx}>
              {c.text}
            </p>
          ))}
        </div>
        <div className="dm-path-nav" role="group" aria-label="Career stops">
          {CHAPTERS.map((c, i) => (
            <button key={c.id} type="button" onClick={() => jump(i)} aria-current={i === idx ? 'step' : undefined}>
              <span>{c.where}</span>
              <small>{c.when}</small>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- departures */
function Plus() {
  return (
    <svg className="dm-plus" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path className="v" d="M12 5v14" />
    </svg>
  );
}

function Row({ w, open, onToggle, mobile }: { w: LabProject; open: boolean; onToggle: () => void; mobile: boolean }) {
  const [orient, setOrient] = useState<'portrait' | 'landscape'>('landscape');
  const status = statusOf(w);
  const live = status === 'Live';
  const id = `dm-d-${w.slug}`;
  const nameFrames = useMemo<Frame[]>(() => [[{ t: w.name }]], [w.name]);
  const yearFrames = useMemo<Frame[]>(() => [[{ t: w.year }]], [w.year]);
  const statusFrames = useMemo<Frame[]>(() => [[{ t: status }]], [status]);
  const mp = mobile ? 3.6 : 6;
  return (
    <li className="dm-dep" data-open={open}>
      <button type="button" className="dm-dep-btn" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span className="dm-sr">
          {w.name}, {w.year}, {status}
        </span>
        <span className="dm-dep-name">
          <Board frames={nameFrames} pitch={mobile ? 5 : 6} padX={0} padY={1} />
        </span>
        <span className="dm-dep-meta">
          <Board frames={yearFrames} auto pitch={mp} padX={0} padY={1} startDelay={160} />
          <Board frames={statusFrames} auto pitch={mp} padX={0} padY={1} startDelay={300} tone={live ? 'status' : 'lit'} />
          <Plus />
        </span>
      </button>
      <div className="dm-detail" id={id} role="region" aria-label={`${w.name} detail`}>
        <div className="dm-detail-clip">
          <div className="dm-detail-in" data-orient={w.media ? orient : undefined}>
            <div className="dm-detail-text">
              <p className="dm-detail-line">{w.line}</p>
              {w.fact && (
                <p className="dm-fact">
                  <strong>{w.fact[0]}</strong>
                  <span>{w.fact[1]}</span>
                </p>
              )}
              <p className="dm-stack">{w.stack.join(', ')}</p>
              <p className="dm-links">
                {w.link && (
                  <a href={w.link.url} target="_blank" rel="noopener noreferrer">
                    {w.link.label}
                  </a>
                )}
                {w.repo && (
                  <a href={w.repo} target="_blank" rel="noopener noreferrer">
                    Source on GitHub
                  </a>
                )}
                {w.page && <a href={`#${w.page}`}>Read the case study</a>}
              </p>
            </div>
            {w.media && <img className="dm-media" src={w.media} alt={`${w.name} screen recording`} loading="lazy" onLoad={(e) => setOrient(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth * 1.1 ? 'portrait' : 'landscape')} />}
          </div>
        </div>
      </div>
    </li>
  );
}

function Departures({ mobile }: { mobile: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const hd = useMemo<Frame[]>(() => [[{ t: 'Things I built' }]], []);
  return (
    <section className="dm-work" id="dm-work" aria-labelledby="dm-work-h">
      <h2 id="dm-work-h" className="dm-h">
        <span className="dm-sr">Things I built</span>
        <Board frames={hd} auto pitch={mobile ? 4 : 5} padX={0} padY={0} />
      </h2>
      <ul className="dm-deps">
        {WORK.map((w) => (
          <Row key={w.slug} w={w} mobile={mobile} open={open === w.slug} onToggle={() => setOpen(open === w.slug ? null : w.slug)} />
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------ writing */
function Writing({ mobile }: { mobile: boolean }) {
  const hd = useMemo<Frame[]>(() => [[{ t: 'Writing' }]], []);
  return (
    <section className="dm-writing" aria-labelledby="dm-writing-h">
      <h2 id="dm-writing-h" className="dm-h">
        <span className="dm-sr">Writing</span>
        <Board frames={hd} auto pitch={mobile ? 4 : 5} padX={0} padY={0} />
      </h2>
      <ul className="dm-posts">
        {POSTS_LIST.map((p) => (
          <li key={p.slug}>
            <a href={`#/post/${p.slug}`} className="dm-post">
              <span className="dm-post-date">
                <Board frames={[[{ t: p.displayDate }]]} auto pitch={3} padX={0} padY={0} lift={false} />
              </span>
              <span className="dm-post-body">
                <span className="dm-post-title">{p.title}</span>
                {p.summary && <span className="dm-post-sum">{p.summary}</span>}
              </span>
              <span className="dm-sr">{p.displayDate} · {p.read}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="dm-all">
        <a href="#/blog">All writing</a>
      </p>
    </section>
  );
}

/* ------------------------------------------------------------ contact */
function Contact({ mobile }: { mobile: boolean }) {
  const [local, domain] = ME.email.split('@');
  const frames = useMemo<Frame[]>(
    () => [
      mobile
        ? [{ t: local.slice(0, 7), gap: 2 }, { t: local.slice(7), gap: 2 }, { t: `@${domain}` }]
        : [{ t: local, gap: 3 }, { t: `@${domain}` }],
    ],
    [mobile, local, domain],
  );
  return (
    <section className="dm-contact" id="dm-contact" aria-labelledby="dm-contact-h">
      <h2 id="dm-contact-h" className="dm-sr">
        Contact
      </h2>
      <Board frames={frames} cols={mobile ? 66 : 92} padX={2} padY={2} />
      <div className="dm-contact-text">
        <p className="dm-lead">{ME.contactLine}</p>
        <p className="dm-mail">
          <a href={`mailto:${ME.email}`}>{ME.email}</a>
        </p>
        <ul className="dm-social">
          {ME.socials.map((s) => (
            <li key={s.key}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.label}
              </a>
            </li>
          ))}
          <li>
            <a href={ME.resume} target="_blank" rel="noopener noreferrer">
              Résumé
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- page */
export default function DotMatrix() {
  const vp = useViewport();
  const reduced = useReduced();
  return (
    <div className="p-dotmatrix">
      <Nav mobile={vp.mobile} />
      <main>
        <Hero vp={vp} reduced={reduced} />
        <Path vp={vp} reduced={reduced} />
        <Departures mobile={vp.mobile} />
        <Writing mobile={vp.mobile} />
        <Contact mobile={vp.mobile} />
      </main>
      <footer className="dm-footer">
        <p>
          {ME.name}, {ME.place}. {ME.role}.
        </p>
      </footer>
    </div>
  );
}
