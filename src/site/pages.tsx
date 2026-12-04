import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ME, WORK } from './data/content';
import { PROJECTS } from '../data/projects';
import { POSTS, POST_ORDER, loadPostBody } from '../data/posts';
import { Fact, Foot, Plate, PlateBar, R, Shell, Word, inkFor, neighbours, projectLinks, titled } from './bits';
import { galleryFor, mediaFor, type Shot } from './media';
import type { PlateSpec } from './stage';

/* ---------- all the work, on one page ---------- */

export function WorkPage({ narrow }: { narrow: boolean }) {
  const rows = useMemo(() => WORK.map((w) => ({ w, ink: inkFor(w.slug), ...mediaFor(w.slug, false) })), []);
  const specs: PlateSpec[] = useMemo(
    () => rows.map((r) => ({ name: r.w.name, ink: r.ink, shots: r.shots.slice(0, 1), aspect: r.shots[0] ? r.shots[0].w / r.shots[0].h : 16 / 10, once: true })),
    [rows],
  );
  return (
    <Shell id="work" title={titled('Work')} away={[`${WORK.length} things, waiting`, 'the work can wait a bit']} narrow={narrow} plates={specs}>
      <section className="f-page" data-tone="bone">
        <div className="f-wrap f-page-head">
          <h1 data-settle>Things I built</h1>
          <p>{WORK.length} of them, live and shipped first. Open one for every screen and recording of it.</p>
        </div>
        <ul className="f-index">
          {rows.map(({ w, ink }, i) => (
            <li key={w.slug}>
              <a className="f-row" href={R.project(w.slug)} data-ink={ink} style={{ '--pi': ink } as CSSProperties}>
                <span className="f-row-year">{w.year}</span>
                <span className="f-row-name">{w.name}</span>
                <span className="f-row-line">{w.line}</span>
                <span className="f-row-pic"><Plate i={i} spec={specs[i]} /></span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <Foot />
    </Shell>
  );
}

/* ---------- one project ---------- */

function Shots({ shots, from, specs, tall }: { shots: Shot[]; from: number; specs: PlateSpec[]; tall?: boolean }) {
  if (!shots.length) return null;
  return (
    <div className={tall ? 'f-gal f-gal-tall' : 'f-gal'}>
      {shots.map((s, k) => (
        <figure key={s.src} data-plate-wrap>
          <Plate i={from + k} spec={specs[from + k]} />
          <PlateBar spec={specs[from + k]} />
        </figure>
      ))}
    </div>
  );
}

export function ProjectPage({ slug, narrow }: { slug: string; narrow: boolean }) {
  const w = WORK.find((x) => x.slug === slug)!;
  const ink = inkFor(slug);
  const P = PROJECTS[slug];
  const { prev, next } = neighbours(slug);

  const { hero, wide, tall, specs } = useMemo(() => {
    const lead = mediaFor(slug, narrow);
    const first = lead.shots[0];
    const rest = galleryFor(slug).filter((s) => s.src !== first?.src);
    const wide = rest.filter((s) => s.w >= s.h);
    const tall = rest.filter((s) => s.w < s.h);
    const one = (s: Shot): PlateSpec => ({ name: w.name, ink, shots: [s], aspect: s.w / s.h, once: s.kind === 'still' });
    const hero: PlateSpec = { name: w.name, ink, shots: first ? [first] : [], aspect: first ? first.w / first.h : narrow ? 4 / 3 : 21 / 9 };
    return { hero, wide, tall, specs: [hero, ...wide.map(one), ...tall.map(one)] };
  }, [slug, narrow, w.name, ink]);

  return (
    <Shell id={`project:${slug}`} title={titled(w.name)} away={[`${w.name} is waiting`, `back to ${w.name}?`, `${w.name}, on hold`]} narrow={narrow} plates={specs}>
      <article className="f-page f-proj" data-tone="bone" style={{ '--pi': ink } as CSSProperties}>
        <div className="f-wrap">
          <p className="f-back"><a href={R.work}><Word>All work</Word></a></p>
          <header className="f-proj-head">
            <h1 data-settle>{w.name}</h1>
            <p className="f-proj-line">{w.line}</p>
            <div className="f-proj-side">
              <Fact fact={w.fact} />
              <p className="f-pj-meta">
                <span>{w.year}</span>
                <span>{w.stack.join(', ')}</span>
              </p>
              <p className="f-pj-links">{projectLinks(w)}</p>
            </div>
          </header>

          <figure className="f-proj-hero" data-plate-wrap>
            <Plate i={0} spec={hero} />
            <PlateBar spec={hero} />
          </figure>

          {P && (
            <div className="f-proj-body">
              <div className="f-proj-text">
                <p className="f-proj-lead">{P.lead}</p>
                {P.body.map((t) => <p key={t}>{t}</p>)}
              </div>
              <div className="f-proj-list">
                <h2>What it does</h2>
                <ul>
                  {P.features.map((f) => <li key={f}>{f}</li>)}
                </ul>
              </div>
            </div>
          )}

          {wide.length + tall.length > 0 && (
            <section className="f-proj-gal" aria-label={`More of ${w.name}`}>
              <h2 data-settle>Every screen</h2>
              <Shots shots={wide} from={1} specs={specs} />
              <Shots shots={tall} from={1 + wide.length} specs={specs} tall />
            </section>
          )}

          <nav className="f-turn" aria-label="More projects">
            <a href={R.project(prev.slug)} data-ink={inkFor(prev.slug)} style={{ '--pi': inkFor(prev.slug) } as CSSProperties}>
              <span>Previous</span>
              <strong>{prev.name}</strong>
            </a>
            <a href={R.project(next.slug)} data-ink={inkFor(next.slug)} style={{ '--pi': inkFor(next.slug) } as CSSProperties}>
              <span>Next</span>
              <strong>{next.name}</strong>
            </a>
          </nav>
        </div>
      </article>
      <Foot />
    </Shell>
  );
}

/* ---------- writing ---------- */

const ALL_POSTS = POST_ORDER.map((s) => POSTS[s]).filter(Boolean);

export function WritingPage({ narrow }: { narrow: boolean }) {
  return (
    <Shell id="writing" title={titled('Writing')} away={['the reading can wait', 'pages, unturned']} narrow={narrow} plates={[]}>
      <section className="f-page" data-tone="bone">
        <div className="f-wrap f-page-head">
          <h1 data-settle>Writing</h1>
          <p>Notes from building the things on this site: what was hard, and what fixed it.</p>
        </div>
        <div className="f-wrap">
          <ul className="f-posts f-posts-all">
            {ALL_POSTS.map((p) => (
              <li key={p.slug}>
                <a href={R.post(p.slug)}>
                  <span className="f-po-title"><span>{p.title}</span></span>
                  <span className="f-po-meta">{p.displayDate}, {p.read} read</span>
                  {p.summary && <span className="f-po-sum">{p.summary}</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Foot />
    </Shell>
  );
}

/* The post bodies are prerendered, sanitised HTML. On the way in, a picture's
   title becomes its caption. */
function prose(html: string) {
  return html
    .replace(/<p>\s*(<img\b[^>]*?)\s*title="([^"]*)"([^>]*>)\s*<\/p>/g, '<figure>$1$3<figcaption>$2</figcaption></figure>')
    .replace(/<img\b/g, '<img loading="lazy" decoding="async"');
}

export function PostPage({ slug, narrow }: { slug: string; narrow: boolean }) {
  const post = POSTS[slug];
  // the body is its own module, fetched when the post is opened
  const [body, setBody] = useState<{ slug: string; html: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    setFailed(false);
    loadPostBody(slug).then(
      (html) => on && setBody({ slug, html: prose(html) }),
      () => on && setFailed(true),
    );
    return () => {
      on = false;
    };
  }, [slug]);
  const html = body?.slug === slug ? body.html : null;
  const i = ALL_POSTS.findIndex((p) => p.slug === slug);
  const next = ALL_POSTS[(i + 1) % ALL_POSTS.length];
  const about = WORK.find((w) => w.writeup && R.post(w.writeup) === R.post(slug));

  return (
    <Shell id={`post:${slug}`} title={titled(post.title)} away={['half read, still here', 'the next line is waiting', 'your page is kept']} narrow={narrow} plates={[]}>
      <article className="f-page f-post" data-tone="bone">
        <div className="f-wrap f-post-grid">
          <p className="f-back"><a href={R.writing}><Word>All writing</Word></a></p>
          <header className="f-post-head">
            <h1>{post.title}</h1>
            {post.summary && <p className="f-post-sum">{post.summary}</p>}
          </header>
          <aside className="f-post-rail">
            <p>{post.displayDate}</p>
            <p>{post.read} read</p>
            <p>{post.tag}</p>
            <p>{ME.name}</p>
            {about && <p><a href={R.project(about.slug)} data-ink={inkFor(about.slug)}><Word>{`The project: ${about.name}`}</Word></a></p>}
          </aside>
          {html ? (
            <div className="f-prose" dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <div className="f-prose f-prose-wait" aria-busy={!failed}>
              {failed && <p>This post did not load. Check your connection and <a href={R.post(slug)} onClick={() => location.reload()}>load it again</a>.</p>}
            </div>
          )}
          {post.links && post.links.length > 0 && (
            <p className="f-post-links">
              {post.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer"><Word>{l.label}</Word></a>)}
            </p>
          )}
          {next && next.slug !== slug && (
            <nav className="f-turn f-turn-one" aria-label="More writing">
              <a href={R.post(next.slug)}>
                <span>Next</span>
                <strong>{next.title}</strong>
              </a>
            </nav>
          )}
        </div>
      </article>
      <Foot />
    </Shell>
  );
}

/* ---------- no such page ---------- */

export function NotFound({ narrow }: { narrow: boolean }) {
  return (
    <Shell id="lost" title={titled('Not found')} away={['still nothing here']} narrow={narrow} plates={[]} tone="ultra">
      <section className="f-page f-lost" data-tone="ultra">
        <div className="f-wrap">
          <h1>404</h1>
          <p className="f-lead">Nothing is set at this address. The page may have moved, or the link was mistyped.</p>
          <p className="f-lost-links">
            <a href={R.home}><Word>Home</Word></a>
            <a href={R.work}><Word>Work</Word></a>
            <a href={R.writing}><Word>Writing</Word></a>
            <a href={R.contact}><Word>Contact</Word></a>
          </p>
        </div>
      </section>
    </Shell>
  );
}
