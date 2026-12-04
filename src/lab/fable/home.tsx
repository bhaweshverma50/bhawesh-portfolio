import { useMemo, type CSSProperties } from 'react';
import { CHAPTERS, ME, POSTS_LIST, WORK } from '../content';
import { Colophon, PlayMark, Plate, PlateBar, R, Reach, Shell, Word, inkFor, projectLinks } from './bits';
import { mediaFor } from './media';
import type { PlateSpec } from './stage';

/* chapter colours, tuned to sit on the ink ground */
const CHAPTER_INK: Record<string, string> = { useready: '#FF86B0', terawe: '#97A2FF', sanas: '#3FDCA0' };

const WORDS = {
  name: ME.name.toUpperCase().split(' '),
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

export function Home({ narrow }: { narrow: boolean }) {
  const projects = useMemo(() => WORK.map((w) => ({ w, ink: inkFor(w.slug), ...mediaFor(w.slug, narrow) })), [narrow]);
  const specs: PlateSpec[] = useMemo(() => projects.map((p) => ({ name: p.w.name, ink: p.ink, shots: p.shots, aspect: p.aspect })), [projects]);

  return (
    <Shell id="home" narrow={narrow} plates={specs} words={WORDS}>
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
          <article key={w.slug} className="f-pj" data-plate-wrap style={{ '--pi': ink, '--ar': String(aspect) } as CSSProperties}>
            <div className="f-pj-text">
              <div className="f-pj-head">
                <h3><a href={R.project(w.slug)} data-ink={ink}><span className="f-rs">{w.name}</span></a></h3>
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
                <p className="f-pj-links">{projectLinks(w, { study: true })}</p>
              </div>
            </div>
            <div className="f-pj-media">
              <Plate i={i} spec={specs[i]} />
              <PlateBar spec={specs[i]} />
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
                <a href={R.post(p.slug)}>
                  <span className="f-po-title"><span>{p.title}</span></span>
                  <span className="f-po-meta">{p.displayDate}, {p.read} read</span>
                  {p.summary && <span className="f-po-sum">{p.summary}</span>}
                </a>
              </li>
            ))}
          </ul>
          <p className="f-wr-all"><a href={R.writing}><Word>All writing</Word></a></p>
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
              <Reach />
              <Colophon />
            </div>
          </div>
        </div>
      </section>
    </Shell>
  );
}
