import { useEffect, useMemo, useRef, useState } from 'react';
import { ME, CHAPTERS, WORK, POSTS_LIST } from '../content';
import './type.css';

const SECTIONS = ['Hello', 'Path', 'Work', 'Writing', 'Contact'] as const;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const pad = (n: number, l = 2) => String(n).padStart(l, '0');
const RING_STEP = 24; // degrees between strip cards

/* Poster: a typeset wall panel. SVG textLength stretches each line to the
   poster edge to edge, so the type is the surface, not decoration on it. */
function Poster({ lines, tone, vertical }: { lines: string[]; tone: 'blue' | 'paper' | 'navy'; vertical?: boolean }) {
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
        <text key={i} x="3" y={ys[i]} fontSize={size} textLength={94} lengthAdjust="spacingAndGlyphs" className="ptxt">
          {t}
        </text>
      ))}
    </svg>
  );
}

type Tone = 'blue' | 'paper' | 'navy';
interface P { lines: string[]; tone: Tone; vertical?: boolean }
const up = (s: string) => s.toUpperCase();
const yr = (s: string) => s.split(' ')[0];

export default function TypePrototype() {
  const root = useRef<HTMLDivElement>(null);
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 760px)').matches);
  const [flat, setFlat] = useState(() => matchMedia('(max-width: 760px)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Wall words: only names, services, places and years from content.ts. */
  const walls = useMemo(() => {
    const V = (lines: string[], tone: Tone): P => ({ lines, tone, vertical: true });
    if (mobile) {
      const t: Tone[] = ['blue', 'paper', 'navy'];
      return {
        left: [V(['VOICE AI'], t[0]), V(['MAC APPS'], t[1]), V([up(ME.first)], t[2])],
        right: [V([up(WORK[2].name)], t[0]), V([up(WORK[3].name)], t[1]), V([up(WORK[1].name)], t[2])],
        top: [{ lines: ['AI TOOLS'], tone: t[1] }, { lines: ['BACKENDS'], tone: t[0] }, { lines: [up(ME.place.split(',')[0])], tone: t[2] }],
        bottom: [...CHAPTERS].reverse().map((c, i) => ({ lines: [`${up(c.where)} ${yr(c.when)}`], tone: t[2 - i] })),
      };
    }
    const left: P[] = [
      { lines: [up(ME.first), 'VERMA'], tone: 'blue' },
      { lines: ['VOICE AI', yr(CHAPTERS[2].when)], tone: 'paper' },
      { lines: ['MAC APPS', WORK[4].year], tone: 'navy' },
    ];
    const right: P[] = [
      { lines: [up(WORK[1].name), WORK[1].year], tone: 'paper' },
      { lines: [up(WORK[3].name), up(WORK[4].name)], tone: 'blue' },
      { lines: [up(WORK[2].name), up(WORK[6].name)], tone: 'navy' },
    ];
    const top: P[] = [
      { lines: ['AI TOOLS'], tone: 'paper' },
      { lines: ['BACKENDS'], tone: 'blue' },
      { lines: [up(ME.place.split(',')[0])], tone: 'navy' },
    ];
    const bottom: P[] = CHAPTERS.map((c, i) => ({
      lines: [`${up(c.where)} ${yr(c.when)}`],
      tone: (['blue', 'paper', 'navy'] as Tone[])[i],
    }));
    return { left, right: [...right].reverse(), top, bottom: [...bottom].reverse() };
  }, [mobile]);

  useEffect(() => {
    const el = root.current!;
    const mqM = matchMedia('(max-width: 760px)');
    const mqR = matchMedia('(prefers-reduced-motion: reduce)');
    const q = <T extends Element>(s: string) => el.querySelector<T>(s);
    const qa = <T extends Element>(s: string) => Array.from(el.querySelectorAll<T>(s));
    const intro = q<HTMLElement>('.intro')!;
    const stage = q<HTMLElement>('.stage')!;
    const tunnel = q<HTMLElement>('.tunnel')!;
    const caption = q<HTMLElement>('.cap')!;
    const sections = qa<HTMLElement>('[data-sec]');
    const morphs = qa<HTMLElement>('[data-morph]');
    const strip = q<HTMLElement>('.strip')!;
    const ring = q<HTMLElement>('.ring')!;
    const cards = qa<HTMLElement>('.rcard');
    const band = q<HTMLElement>('.band')!;
    const track = q<HTMLElement>('.track')!;
    const cnt = q<HTMLElement>('.cnt-n')!;
    const cntName = q<HTMLElement>('.cnt-s')!;
    const pctEl = q<HTMLElement>('.pct')!;
    const fill = q<HTMLElement>('.ruler-fill')!;
    const stripNo = q<HTMLElement>('.sn-i')!;
    const stripName = q<HTMLElement>('.sn-n')!;

    let raf = 0;
    let px = 0, py = 0, tx = 0, ty = 0;
    let lastSec = -1, lastCard = -1, lastPct = '';
    let reduced = mqR.matches;
    let mobile = mqM.matches;
    const dpr = () => (mobile ? 1 : Math.min(devicePixelRatio || 1, 1.5));
    void dpr;

    const geometry = () => {
      const W = stage.clientWidth, H = stage.clientHeight;
      const P = H * (mobile ? 0.95 : 1.05);
      const L = P * (mobile ? 2.1 : 2.5);
      el.style.setProperty('--W', `${W}px`);
      el.style.setProperty('--H', `${H}px`);
      el.style.setProperty('--L', `${L}px`);
      el.style.setProperty('--P', `${P}px`);
      return { L };
    };
    let geo = geometry();

    const update = () => {
      raf = 0;
      const vh = innerHeight;
      const y = scrollY;

      /* tunnel */
      let p = 1;
      if (!reduced) {
        const r = intro.getBoundingClientRect();
        p = clamp(-r.top / Math.max(1, r.height - vh));
        if (r.bottom > -50 && r.top < vh) {
          const k = clamp(p / 0.9);
          const T = geo.L * (0.45 * k + 0.55 * smooth(k));
          px += (tx - px) * 0.09;
          py += (ty - py) * 0.09;
          const tilt = 1 - smooth(clamp(p / 0.9));
          tunnel.style.transform = `rotateX(${(-py * 3.2 * tilt).toFixed(3)}deg) rotateY(${(px * 4 * tilt).toFixed(3)}deg) translateZ(${T.toFixed(1)}px)`;
          caption.style.opacity = String(1 - clamp(p / 0.14));
          caption.style.pointerEvents = p > 0.14 ? 'none' : 'auto';
          if (Math.abs(tx - px) + Math.abs(ty - py) > 0.002) schedule();
        }
      }

      /* instrument header */
      const total = document.documentElement.scrollHeight - vh;
      const pct = clamp(y / Math.max(1, total));
      const ptxt = pad(Math.round(pct * 100), 3);
      if (ptxt !== lastPct) {
        lastPct = ptxt;
        pctEl.textContent = ptxt;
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
      }

      /* width morphs */
      morphs.forEach((m) => {
        if (reduced) return;
        const r = m.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        const t = smooth(clamp((vh - r.top) / (vh + r.height)));
        m.style.setProperty('--wa', (150 - 100 * t).toFixed(1));
        m.style.setProperty('--wb', (50 + 100 * t).toFixed(1));
      });

      /* marquee, once */
      if (!reduced) {
        const r = band.getBoundingClientRect();
        if (r.bottom > 0 && r.top < vh) {
          const t = clamp((vh - r.top) / (vh + r.height));
          const over = Math.max(0, track.scrollWidth - band.clientWidth);
          track.style.transform = `translate3d(${(-t * over).toFixed(1)}px,0,0)`;
        }
      }

      /* curved strip */
      const sr = strip.getBoundingClientRect();
      if (sr.bottom > -100 && sr.top < vh + 100) {
        const s = reduced || mobile ? 0 : clamp(-sr.top / Math.max(1, sr.height - vh));
        const pos = s * (cards.length - 1);
        if (!reduced && !mobile) {
          ring.style.setProperty('--ry', `${(-pos * RING_STEP).toFixed(3)}deg`);
          cards.forEach((c, i) => c.style.setProperty('--d', Math.abs(i - pos).toFixed(2)));
        }
        const ci = Math.round(pos);
        if (ci !== lastCard) {
          lastCard = ci;
          stripNo.textContent = `${pad(ci + 1)} / ${pad(cards.length)}`;
          stripName.textContent = WORK[ci].name;
        }
      }
    };
    function schedule() {
      if (!raf) raf = requestAnimationFrame(update);
    }

    const onPointer = (e: PointerEvent) => {
      tx = (e.clientX / innerWidth - 0.5) * 2;
      ty = (e.clientY / innerHeight - 0.5) * 2;
      schedule();
    };
    const onResize = () => {
      geo = geometry();
      schedule();
    };
    const onMq = () => {
      reduced = mqR.matches;
      mobile = mqM.matches;
      setFlat(mobile || reduced);
      setMobile(mobile);
      geo = geometry();
      tunnel.style.transform = '';
      ring.style.removeProperty('--ry');
      track.style.transform = '';
      schedule();
    };
    schedule();
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', onResize);
    if (!mobile) addEventListener('pointermove', onPointer, { passive: true });
    mqM.addEventListener('change', onMq);
    mqR.addEventListener('change', onMq);
    document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', onResize);
      removeEventListener('pointermove', onPointer);
      mqM.removeEventListener('change', onMq);
      mqR.removeEventListener('change', onMq);
    };
  }, []);

  const goto = (sel: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const t = root.current?.querySelector(sel);
    if (t) window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  const bandWords = ['VOICE AI', 'MAC APPS', 'AI TOOLS', 'BACKENDS'];

  return (
    <div className={`p-type${flat ? ' flat' : ''}`} ref={root}>
      <header className="hd">
        <a className="hd-name" href="#/lab/type" onClick={goto('.intro')}>{ME.name}</a>
        <div className="hd-ins" aria-hidden="true">
          <span className="dm cnt"><span className="cnt-n">01 / 05</span> <span className="cnt-s">Hello</span></span>
          <span className="dm pctw"><span className="pct">000</span>%</span>
        </div>
        <nav className="hd-nav" aria-label="Site">
          <a href="#/work">Work</a>
          <a href="#/blog">Writing</a>
          <a href="#/lab/type" onClick={goto('#contact')}>Contact</a>
        </nav>
        <div className="ruler" aria-hidden="true"><div className="ruler-base" /><div className="ruler-fill" /></div>
      </header>

      <main>
        {/* 01: the flight through the typeset box, landing on the hero */}
        <section className="intro" data-sec>
          <div className="stage">
            <div className="tunnel">
              <div className="wall wl" aria-hidden="true">{walls.left.map((p, i) => <Poster key={i} {...p} />)}</div>
              <div className="wall wr" aria-hidden="true">{walls.right.map((p, i) => <Poster key={i} {...p} />)}</div>
              <div className="wall wt" aria-hidden="true">{walls.top.map((p, i) => <Poster key={i} {...p} />)}</div>
              <div className="wall wb" aria-hidden="true">{walls.bottom.map((p, i) => <Poster key={i} {...p} />)}</div>
            <div className="panel">
              <div className="panel-in">
                <h1 className="name"><span>{ME.first}</span> <span>Verma</span></h1>
                <div className="hero-cols">
                  <p className="hero-line">{ME.line}</p>
                  <div className="hero-side">
                    <p>{ME.sub}</p>
                    <p className="hero-role">{ME.role}. {ME.place}.</p>
                    <div className="hero-cta">
                      <a className="tbtn solid" href="#/lab/type" onClick={goto('.strip')}>See the work</a>
                      <a className="tbtn" href="#/lab/type" onClick={goto('#contact')}>Write to me</a>
                    </div>
                  </div>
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

        {/* 02: the path, each place set in two widths that trade as you scroll */}
        <section className="path" data-sec id="path">
          <h2 className="sec-h">From proof of concept to live calls.</h2>
          {CHAPTERS.map((c) => (
            <article className="chap" key={c.id} data-morph style={{ ['--wa' as string]: 120, ['--wb' as string]: 80 }}>
              <p className="when dm">{c.when}</p>
              <h3 className="pair" aria-label={c.where}>
                <span className="pw-a" aria-hidden="true">{up(c.where)}</span>
                <span className="pw-b" aria-hidden="true">{up(c.where)}</span>
              </h3>
              <div className="chap-t">
                <p className="chap-title">{c.title}</p>
                <p>{c.text}</p>
              </div>
            </article>
          ))}
        </section>

        {/* the one marquee, driven by scroll position */}
        <div className="band" aria-hidden="true">
          <div className="track">
            {[0, 1].map((k) => bandWords.map((w) => (
              <span key={`${k}${w}`} className={k ? 'dup' : undefined}>{w}<i /></span>
            )))}
          </div>
        </div>
        <p className="sr-only">Voice AI, Mac apps, AI tools, backends.</p>

        {/* 03: curved strip of real work, then the plain list */}
        <section className="work" data-sec id="work">
          <div className="strip">
            <div className="strip-stage">
              <div className="strip-head">
                <h2 className="sec-h">Things I made, and where to try them.</h2>
                <p className="hint"><span className="h-d">Scroll to turn the strip.</span><span className="h-m">Swipe the strip.</span> The full list is just below.</p>
              </div>
              <div className="ring" aria-hidden="true">
                {WORK.map((w, i) => (
                  <div className={`rcard ${w.media ? 'has-media' : `typeset t${i % 3}`}`} key={w.slug} style={{ ['--i' as string]: i }}>
                    {w.media ? (
                      <div className="rmedia"><img src={w.media} alt="" loading="lazy" decoding="async" /></div>
                    ) : (
                      <div className="rtype">
                        <span className="rt-name">{w.name}</span>
                        {w.fact ? (
                          <span className="rt-fact"><b>{w.fact[0]}</b>{w.fact[1]}</span>
                        ) : (
                          <span className="rt-fact">{w.line}</span>
                        )}
                      </div>
                    )}
                    <div className="rcap"><span>{w.name}</span><span className="dm">{w.year}</span></div>
                  </div>
                ))}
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
                {w.fact && (
                  <p className="r-fact"><b>{w.fact[0]}</b><span>{w.fact[1]}</span></p>
                )}
              </li>
            ))}
          </ol>
        </section>

        {/* 04: writing */}
        <section className="writing" data-sec id="writing">
          <h2 className="sec-h">Writing</h2>
          <ul className="posts">
            {POSTS_LIST.map((po) => (
              <li key={po.slug}>
                <a href={`#/post/${po.slug}`}>
                  <span className="dm po-d">{po.displayDate}</span>
                  <span className="po-t">{po.title}</span>
                  {po.summary && <span className="po-s">{po.summary}</span>}
                </a>
              </li>
            ))}
          </ul>
          <p className="all"><a href="#/blog">All writing</a></p>
        </section>

        {/* 05: contact */}
        <section className="contact" data-sec id="contact">
          <h2 className="c-h">Have something you want built?</h2>
          <p className="c-sub">Write to me. I reply within a day.</p>
          <a className="c-mail" href={`mailto:${ME.email}`}>{ME.email}</a>
          <div className="c-links">
            {ME.socials.map((s) => (
              <a key={s.key} href={s.url} target="_blank" rel="noreferrer">{s.label}</a>
            ))}
            <a href={ME.resume}>Résumé (PDF)</a>
          </div>
        </section>
      </main>

      <footer className="foot">
        <span>{ME.name}. {ME.role}. {ME.place}.</span>
        <span className="dm">2026</span>
      </footer>
    </div>
  );
}
