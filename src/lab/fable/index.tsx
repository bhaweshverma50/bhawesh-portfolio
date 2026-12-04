import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CHAPTERS, ME, POSTS_LIST, WORK } from '../content';
import { mediaFor } from './media';
import { mountStage } from './stage';
import './fable.css';

const FONTS = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap';

/* Inks. Ultramarine is the outside, bone is the inside of a letter, ink is
   the text and the deepest room. Vermilion, green, rose and ultramarine are
   the product inks: every project prints in one, taken from the product
   itself. Sun is the visitor: the action, the focus ring, the selection. */
const INK = {
  bone: '#F3EFE3',
  ink: '#0D1030',
  ultra: '#2431E8',
  verm: '#F4502A',
  green: '#0A8F63',
  rose: '#DE3577',
  sun: '#FFC531',
};

const PROJECT_INK: Record<string, string> = {
  'crochet-shivani': INK.verm,
  callwright: INK.ultra,
  validatyr: INK.green,
  spacelens: INK.rose,
  perch: INK.ultra,
  'call-insights-slm': INK.green,
  fireglass: INK.verm,
  'git-switch': INK.ultra,
};

/* chapter colours, tuned to sit on the ink ground */
const CHAPTER_INK: Record<string, string> = { useready: '#FF86B0', terawe: '#97A2FF', sanas: '#3FDCA0' };

const NAME = ME.name.toUpperCase().split(' ');
const WORDS = {
  name: NAME,
  // the four things the hero line says he builds
  inside: ['VOICE AI', 'MAC APPS', 'AI TOOLS', 'BACKENDS'],
  deeper: CHAPTERS.map((c) => `${c.where.toUpperCase()} ${c.when.split(' ')[0]}`),
  close: ['WRITE', 'TO ME'],
  mail: ME.email.toUpperCase().replace('@', ' @').split(' '),
};

/* months since November 2021, the first month of the first job */
const NOW = (() => {
  const d = new Date();
  return (d.getFullYear() - 2021) * 12 + d.getMonth() - 10 + 1;
})();
const YEARS = [2022, 2023, 2024, 2025, 2026].map((y) => ({ y, at: (y - 2021) * 12 - 10 })).filter((x) => x.at < NOW);

/** A short link or button whose word widens when it has your attention. The
    hidden copy holds the widest width, so nothing beside it ever moves. */
function Word({ children }: { children: string }) {
  return (
    <span className="f-wd" data-t={children}>
      <span>{children}</span>
    </span>
  );
}

const PlayMark = () => (
  <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
    <path d="M3 1.8v8.4l7-4.2z" fill="currentColor" />
  </svg>
);

export default function Fable() {
  const root = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 820px)').matches);

  const projects = useMemo(() => WORK.map((w) => ({ w, ink: PROJECT_INK[w.slug] ?? INK.ultra, ...mediaFor(w.slug, narrow) })), [narrow]);

  useEffect(() => {
    const mq = matchMedia('(max-width: 820px)');
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    const pre = [
      ['preconnect', 'https://fonts.googleapis.com'],
      ['preconnect', 'https://fonts.gstatic.com'],
      ['stylesheet', FONTS],
    ].map(([rel, href]) => {
      const l = document.createElement('link');
      l.rel = rel;
      l.href = href;
      if (href.includes('gstatic')) l.crossOrigin = '';
      document.head.appendChild(l);
      return l;
    });
    document.documentElement.classList.add('p-fable-doc');
    return () => {
      mq.removeEventListener('change', onChange);
      pre.forEach((l) => l.remove());
      document.documentElement.classList.remove('p-fable-doc');
    };
  }, []);

  useEffect(() => {
    return mountStage(root.current!, {
      narrow,
      colors: INK,
      projects: projects.map((p) => ({ name: p.w.name, ink: p.ink, shots: p.shots, aspect: p.aspect })),
      words: WORDS,
      email: ME.email,
    });
  }, [narrow, projects]);

  const vars = {
    '--bone': INK.bone, '--ink': INK.ink, '--ultra': INK.ultra, '--verm': INK.verm,
    '--green': INK.green, '--rose': INK.rose, '--sun': INK.sun,
  } as CSSProperties;

  const links = (w: (typeof WORK)[number]) => {
    const out: ReactNode[] = [];
    if (w.link) out.push(<a key="l" href={w.link.url} target="_blank" rel="noreferrer"><Word>{w.link.label}</Word></a>);
    if (w.page) out.push(<a key="p" href={`#${w.page}`}><Word>Case study</Word></a>);
    if (w.repo) out.push(<a key="r" href={w.repo} target="_blank" rel="noreferrer"><Word>Source</Word></a>);
    return out;
  };

  return (
    <div className="p-fable" ref={root} style={vars} key={narrow ? 'n' : 'w'}>
      <header className="f-hd" data-tone="clear">
        <a className="f-hd-name" href="#/lab/fable" data-go="top"><Word>{ME.name}</Word></a>
        <nav aria-label="Site">
          <a href="#/work"><Word>Work</Word></a>
          <a href="#/blog"><Word>Writing</Word></a>
          <a href="#/lab/fable" data-go="contact"><Word>Contact</Word></a>
        </nav>
      </header>

      <main>
        <section className="f-hero f-pin" aria-label="Introduction">
          <div className="f-stick">
            <canvas className="f-sky" aria-hidden="true" />
            <div className="f-pin-in">
              <h1 className="f-lock" data-area>
                {ME.name.split(' ').map((n) => <span key={n}>{n} </span>)}
              </h1>
              <div className="f-pin-copy f-hero-copy">
                <div className="f-hero-say">
                  <p className="f-lead">{ME.line}</p>
                  <button type="button" className="f-cue" data-fly>
                    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="1.75" y="1.75" width="16.5" height="16.5" />
                      <rect x="6" y="6" width="8" height="8" />
                      <path d="M10 9.4v1.2" strokeLinecap="square" />
                    </svg>
                    <span>Scroll to go inside the name, or press here</span>
                  </button>
                </div>
                <div className="f-hero-side">
                  <p className="f-sub">{ME.sub}</p>
                  <p className="f-role">{ME.role}. {ME.place}.</p>
                  <p className="f-acts">
                    <a className="f-btn f-solid" href="#/lab/fable" data-go="work"><Word>See the work</Word></a>
                    <a className="f-btn" href="#/lab/fable" data-go="contact"><Word>Write to me</Word></a>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="f-path" data-tone="ink">
          <div className="f-wrap">
            <h2 data-settle>The path so far</h2>
            <div className="f-axis" data-total={NOW} aria-hidden="true">
              <div className="f-axis-track" style={{ '--n': NOW } as CSSProperties}>
                {YEARS.map((x) => <span key={x.y} style={{ left: `${(x.at / NOW) * 100}%` }}>{x.y}</span>)}
                <i className="f-axis-mark"><b className="f-axis-read" /></i>
              </div>
            </div>
            <ol className="f-chapters">
              {CHAPTERS.map((c) => {
                const end = c.end ?? NOW;
                return (
                  <li key={c.id} className="f-ch" data-start={c.start} data-end={end} tabIndex={-1} style={{ '--c': CHAPTER_INK[c.id], '--n': NOW } as CSSProperties}>
                    <p className="f-ch-when">{c.when}</p>
                    <h3 className="f-ch-where" data-settle>{c.where}</h3>
                    <div className="f-ch-ruler" aria-hidden="true">
                      <i style={{ left: `${(c.start / NOW) * 100}%`, width: `${((end - c.start) / NOW) * 100}%`, '--k': end - c.start } as CSSProperties} />
                    </div>
                    <p className="f-ch-title">{c.title}</p>
                    <p className="f-ch-text">{c.text}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <section className="f-work" data-tone="bone">
          <div className="f-wrap f-work-head">
            <h2 data-settle>Things I built</h2>
            <p>Real screens and recordings of each one. Press and hold a picture to see it set in type.</p>
          </div>
          {projects.map(({ w, ink, shots, aspect }, i) => (
            <article key={w.slug} className="f-pj" style={{ '--pi': ink, '--ar': String(aspect) } as CSSProperties}>
              <div className="f-pj-text">
                <div className="f-pj-head">
                  <h3><span className="f-rs">{w.name}</span></h3>
                  <p className="f-pj-line">{w.line}</p>
                </div>
                <div className="f-pj-more">
                  {w.fact && (
                    <p className="f-pj-fact">
                      <strong>{w.fact[0]}</strong>
                      <span>{w.fact[1]}</span>
                    </p>
                  )}
                  <p className="f-pj-meta">
                    <span>{w.year}</span>
                    <span>{w.stack.join(', ')}</span>
                  </p>
                  <p className="f-pj-links">{links(w)}</p>
                </div>
              </div>
              <div className="f-pj-media">
                <figure className="f-plate" data-plate={i} data-fit="cover">
                  {shots.length ? (
                    <>
                      <img className="f-pm" src={shots[0].src} alt={`${w.name}: ${shots[0].label}`} loading="lazy" decoding="async" hidden={shots[0].kind === 'video'} draggable={false} />
                      <video className="f-pm" muted loop playsInline preload="none" hidden={shots[0].kind !== 'video'} aria-label={`${w.name}: ${shots[0].label}`} />
                    </>
                  ) : (
                    <canvas className="f-pm" role="img" aria-label={`${w.name}, set in type`} />
                  )}
                  <canvas className="f-fx" aria-hidden="true" />
                </figure>
                {shots.length > 0 && (
                  <div className="f-pj-bar">
                    <p className="f-cap">{shots[0].label}</p>
                    <button type="button" className="f-vbtn" hidden={shots[0].kind !== 'video'}>Pause</button>
                  </div>
                )}
                {shots.length > 1 && (
                  <div className="f-thumbs" role="group" aria-label={`More of ${w.name}`}>
                    {shots.map((s, k) => (
                      <button type="button" key={s.src} className="f-th" aria-pressed={k === 0} aria-label={s.label} style={{ aspectRatio: `${s.w} / ${s.h}` }}>
                        <img src={s.src} alt="" loading="lazy" decoding="async" draggable={false} />
                        {s.kind === 'video' && <span className="f-th-play"><PlayMark /></span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>

        <section className="f-writing" data-tone="bone">
          <div className="f-wrap f-wr">
            <h2 data-settle>Writing</h2>
            <ul className="f-posts">
              {POSTS_LIST.map((p) => (
                <li key={p.slug}>
                  <a href={`#/post/${p.slug}`}>
                    <span className="f-po-title"><span>{p.title}</span></span>
                    <span className="f-po-meta">{p.displayDate}, {p.read} read</span>
                    {p.summary && <span className="f-po-sum">{p.summary}</span>}
                  </a>
                </li>
              ))}
            </ul>
            <p className="f-wr-all"><a href="#/blog"><Word>All writing</Word></a></p>
          </div>
        </section>

        <section className="f-close f-pin" aria-label="Contact">
          <div className="f-stick">
            <canvas className="f-sky" aria-hidden="true" />
            <div className="f-pin-in">
              <h2 className="f-lock" data-area>
                <span>Write </span><span>to me</span>
              </h2>
              <div className="f-pin-copy f-close-copy">
                <p className="f-lead">{ME.contactLine}</p>
                <div className="f-reach">
                  <p className="f-mail">
                    <a className="f-email" href={`mailto:${ME.email}`}>{ME.email}</a>
                    <button type="button" className="f-copy" data-copy><span>Copy address</span></button>
                  </p>
                  <ul className="f-socials">
                    {ME.socials.map((s) => (
                      <li key={s.key}><a href={s.url} target="_blank" rel="noreferrer"><Word>{s.label}</Word></a></li>
                    ))}
                    <li><a href={ME.resume} target="_blank" rel="noreferrer"><Word>Résumé</Word></a></li>
                  </ul>
                </div>
                <footer>
                  <span>© {new Date().getFullYear()} {ME.name}</span>
                  <span>{ME.place}</span>
                </footer>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
