import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { ME, WORK, type LabProject } from '../content';
import { mountStage, type PlateSpec, type StageOpts } from './stage';

/* Inks. Ultramarine is the outside, bone is the inside of a letter, ink is
   the text and the deepest room. Vermilion, green, rose and ultramarine are
   the product inks: every project prints in one, taken from the product
   itself. Sun is the visitor: the action, the focus ring, the selection. */
export const INK = {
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
export const inkFor = (slug: string) => PROJECT_INK[slug] ?? INK.ultra;

/* Every page of the prototype lives under the lab route, so nothing leaves it. */
export const R = {
  home: '#/lab/fable',
  work: '#/lab/fable/work',
  writing: '#/lab/fable/writing',
  project: (slug: string) => `#/lab/fable/project/${slug}`,
  /** content.ts stores write-ups as /post/<slug> */
  post: (slugOrRoute: string) => `#/lab/fable/post/${slugOrRoute.replace(/^\/?post\//, '')}`,
};

/** A short link or button whose word widens when it has your attention. The
    hidden copy holds the widest width, so nothing beside it ever moves. */
export function Word({ children }: { children: string }) {
  return (
    <span className="f-wd" data-t={children}>
      <span>{children}</span>
    </span>
  );
}

export const PlayMark = () => (
  <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
    <path d="M3 1.8v8.4l7-4.2z" fill="currentColor" />
  </svg>
);

/** The links a project carries, in one order everywhere. */
export function projectLinks(w: LabProject, opts: { study?: boolean } = {}): ReactNode[] {
  const out: ReactNode[] = [];
  if (w.link) out.push(<a key="l" href={w.link.url} target="_blank" rel="noreferrer"><Word>{w.link.label}</Word></a>);
  if (opts.study) out.push(<a key="p" href={R.project(w.slug)} data-ink={inkFor(w.slug)}><Word>Case study</Word></a>);
  if (!opts.study && w.writeup) out.push(<a key="w" href={R.post(w.writeup)}><Word>How it was built</Word></a>);
  if (w.repo) out.push(<a key="r" href={w.repo} target="_blank" rel="noreferrer"><Word>Source</Word></a>);
  return out;
}

/** A picture frame. The stage finds it by its index into the page's plate list. */
export function Plate({ i, spec, label }: { i: number; spec: PlateSpec; label?: string }) {
  const first = spec.shots[0];
  return (
    <div className="f-plate" data-plate={i} data-fit="cover" data-once={spec.once ? '' : undefined} style={{ '--ar': String(spec.aspect) } as CSSProperties}>
      {first ? (
        <>
          <img className="f-pm" src={first.src} alt={`${spec.name}: ${first.label}`} loading="lazy" decoding="async" hidden={first.kind === 'video'} draggable={false} />
          <video className="f-pm" muted loop playsInline preload="none" hidden={first.kind !== 'video'} aria-label={`${spec.name}: ${first.label}`} />
        </>
      ) : (
        <canvas className="f-pm" role="img" aria-label={label ?? `${spec.name}, set in type`} />
      )}
      <canvas className="f-fx" aria-hidden="true" />
    </div>
  );
}

/** Caption and, for a recording, its play control. */
export function PlateBar({ spec }: { spec: PlateSpec }) {
  const first = spec.shots[0];
  if (!first) return null;
  return (
    <div className="f-pj-bar">
      <p className="f-cap">{first.label}</p>
      <button type="button" className="f-vbtn" hidden={first.kind !== 'video'}>Pause</button>
    </div>
  );
}

export function Header({ home }: { home: boolean }) {
  return (
    <header className="f-hd" data-tone={home ? 'clear' : 'bone'}>
      {home ? (
        <a className="f-hd-name" href={R.home} data-go="top"><Word>{ME.name}</Word></a>
      ) : (
        <a className="f-hd-name" href={R.home}><Word>{ME.name}</Word></a>
      )}
      <nav aria-label="Site">
        <a href={R.work}><Word>Work</Word></a>
        <a href={R.writing}><Word>Writing</Word></a>
        <a href={R.home} data-go="contact"><Word>Contact</Word></a>
      </nav>
    </header>
  );
}

/** How to reach him: the same block closes every page. */
export function Reach() {
  return (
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
  );
}

export function Colophon() {
  return (
    <footer>
      <span>© {new Date().getFullYear()} {ME.name}</span>
      <span>{ME.place}</span>
    </footer>
  );
}

/** The foot of every inner page: the outside colour again, and the way to write. */
export function Foot() {
  return (
    <section className="f-foot" data-tone="clear" aria-label="Contact">
      <div className="f-wrap f-foot-in">
        <h2>Write to me</h2>
        <div className="f-foot-copy">
          <p className="f-lead">{ME.contactLine}</p>
          <Reach />
        </div>
        <Colophon />
      </div>
    </section>
  );
}

/** One page of the prototype: the root, the header and the stage that moves it. */
export function Shell({ id, narrow, plates, words, children }: { id: string; narrow: boolean; plates: PlateSpec[]; words?: StageOpts['words']; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const live = useRef({ plates, words });
  live.current = { plates, words };

  useEffect(() => {
    return mountStage(root.current!, { narrow, colors: INK, plates: live.current.plates, words: live.current.words, email: ME.email });
  }, [id, narrow]);

  const vars = {
    '--bone': INK.bone, '--ink': INK.ink, '--ultra': INK.ultra, '--verm': INK.verm,
    '--green': INK.green, '--rose': INK.rose, '--sun': INK.sun,
  } as CSSProperties;

  return (
    <div className="p-fable" ref={root} style={vars} key={`${id}-${narrow ? 'n' : 'w'}`} data-page={id.split(':')[0]}>
      <Header home={id === 'home'} />
      <main>{children}</main>
    </div>
  );
}

export const neighbours = (slug: string) => {
  const i = WORK.findIndex((w) => w.slug === slug);
  const n = WORK.length;
  return { prev: WORK[(i - 1 + n) % n], next: WORK[(i + 1) % n] };
};
