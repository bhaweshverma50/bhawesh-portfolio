import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ME, CHAPTERS, WORK, POSTS_LIST, type LabProject } from '../content';
import { SITE } from '../../config/site';
import { createPlate, type PlateState } from './plate';
import { createEtch, lens as sharedLens, tickEtch } from './etch';
import './signal.css';

/* Seven wavelengths, the only colour on the page. Sodium (589) is reserved for contact. */
const HUE = {
  violet: '#8a63ff',
  blue: '#4a74ff',
  cyan: '#27d6f0',
  green: '#58e064',
  sodium: '#ffc21a',
  orange: '#ff8a2a',
  red: '#ff4a40',
} as const;
const WORK_HUES = [HUE.green, HUE.orange, HUE.red, HUE.violet, HUE.blue, HUE.cyan, HUE.green, HUE.orange];
const CHAPTER_HUES = [HUE.violet, HUE.blue, HUE.cyan];
const POST_HUES = [HUE.blue, HUE.cyan, HUE.green];

type Form = 'live' | 'src' | 'past' | 'sodium';
const hue = (c: string) => ({ '--hue': c }) as CSSProperties;

function Row({ id, color, form, children }: { id?: string; color: string; form: Form; children: ReactNode }) {
  return (
    <section id={id} className={`sg-row sg-form-${form}`} style={hue(color)} data-row>
      <i className="sg-seg" aria-hidden="true" />
      <i className="sg-tick" aria-hidden="true" />
      <i className="sg-probe" aria-hidden="true" />
      {children}
    </section>
  );
}


/* A project plate: real media (or a word) etched as scanlines; the lens reveals the real image. */
function EtchPlate({ src, text, sub, label }: { src?: string; text?: string; sub?: string; label: string }) {
  const fig = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const im = useRef<HTMLImageElement>(null);
  const [ratio, setRatio] = useState(src ? 0 : 2);

  useEffect(() => {
    const canvas = cv.current!;
    let dead = false;
    let etch: ReturnType<typeof createEtch> = null;
    const start = (source: HTMLImageElement | HTMLCanvasElement, animated: boolean) => {
      if (dead) return;
      etch = createEtch(canvas, source, animated);
    };
    if (src) {
      const img = im.current!;
      const go = () => {
        if (dead || !img.naturalWidth) return;
        setRatio(img.naturalWidth / img.naturalHeight);
        fig.current?.classList.toggle('sg-portrait', img.naturalHeight > img.naturalWidth);
        requestAnimationFrame(() => start(img, /\.gif$/i.test(src)));
      };
      if (img.complete) go();
      else img.addEventListener('load', go, { once: true });
    } else if (text) {
      const draw = async () => {
        try { await document.fonts.load('700 200px "Schibsted Grotesk"'); } catch { /* fallback font */ }
        if (dead) return;
        const c = document.createElement('canvas');
        c.width = 1200; c.height = 600;
        const g = c.getContext('2d')!;
        g.fillStyle = '#000'; g.fillRect(0, 0, 1200, 600);
        g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
        const fit = (s: string, max: number, w: number) => {
          let f = max;
          g.font = `700 ${f}px "Schibsted Grotesk", system-ui, sans-serif`;
          while (g.measureText(s).width > w && f > 24) { f -= 6; g.font = `700 ${f}px "Schibsted Grotesk", system-ui, sans-serif`; }
          return f;
        };
        if (sub) {
          const f = fit(text, 330, 1040);
          g.fillText(text, 80, 330);
          const f2 = Math.min(64, fit(sub, 64, 1040));
          g.font = `600 ${f2}px "Schibsted Grotesk", system-ui, sans-serif`;
          g.fillText(sub, 84, 330 + f2 + 56);
          void f;
        } else {
          const words = text.split(' ');
          const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : words.length === 2 ? words : [text];
          const f = Math.min(...lines.map((l) => fit(l, lines.length > 1 ? 230 : 300, 1040)));
          g.font = `700 ${f}px "Schibsted Grotesk", system-ui, sans-serif`;
          const total = lines.length * f * 0.98;
          lines.forEach((l, i) => g.fillText(l, 80, 300 - total / 2 + f * 0.8 + i * f * 0.98));
        }
        start(c, false);
      };
      draw();
    }
    return () => {
      dead = true;
      etch?.destroy();
    };
  }, [src, text, sub]);

  return (
    <figure className="sg-mat" ref={fig} style={ratio && ratio < 1 ? { maxWidth: `min(300px, calc(64vh * ${ratio} + 28px))` } : undefined}>
      {src && <img ref={im} className="sg-src" src={src} alt={label} />}
      <canvas
        ref={cv}
        className="sg-etch"
        style={{ aspectRatio: ratio || 1.6 }}
        {...(src || sub ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      />
    </figure>
  );
}

function workForm(w: LabProject): Form {
  if (w.link) return 'live';
  if (w.repo) return 'src';
  return 'past';
}

export default function Signal() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const canvas = canvasRef.current!;
    const html = document.documentElement;
    html.classList.add('p-signal-on');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 700;

    /* which row is at reading height: its tick extends to a full plate */
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.target.parentElement?.classList.toggle('sg-on', e.isIntersecting)),
      { rootMargin: '-28% 0px -52% 0px' },
    );
    root.querySelectorAll('.sg-probe').forEach((n) => io.observe(n));

    const plate = createPlate(canvas, coarse ? 3 : 5);
    let raf = 0;
    const cleanups: Array<() => void> = [() => io.disconnect()];

    if (plate) {
      let W = innerWidth;
      let H = innerHeight;
      const dprNow = () => (coarse ? 1 : Math.min(1.5, devicePixelRatio || 1));
      const size = () => {
        W = innerWidth;
        H = innerHeight;
        plate.resize(W, H, dprNow());
      };
      size();

      const s: PlateState = { mouseX: W * 0.64, mouseY: H * 0.42, lens: 170, noise: 1, amp: 0, cast: 0, time: 0, specX: 0, specW: 500 };
      let tx = s.mouseX;
      let ty = s.mouseY;
      let lastMove = 0;
      let prog = 0;
      let progT = 0;
      const readProg = () => {
        const max = html.scrollHeight - innerHeight;
        progT = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      };
      const specC = () => (coarse ? W * 0.5 : W * 0.71);
      const setLens = () => {
        s.specW = coarse ? W * 0.78 : Math.min(420, W * 0.32);
        s.specX = specC() - s.specW / 2;
        s.lens = (coarse ? 118 : 205) * (1 + 0.22 * prog);
      };

      if (reduce) {
        /* composed still frame */
        const still = () => {
          size();
          s.mouseX = specC() - 20;
          s.mouseY = H * 0.46;
          s.noise = 0.62;
          s.amp = 1;
          s.cast = 0.2;
          s.time = 41;
          prog = 0.1;
          setLens();
          plate.draw(s);
          sharedLens.x = s.mouseX; sharedLens.y = s.mouseY; sharedLens.r = s.lens * 0.85; sharedLens.amp = s.amp;
          tickEtch();
        };
        still();
        addEventListener('resize', still);
        cleanups.push(() => removeEventListener('resize', still));
      } else {
        readProg();
        prog = progT;
        const onMove = (x: number, y: number) => {
          tx = x;
          ty = y;
          lastMove = performance.now();
        };
        const pm = (e: PointerEvent) => onMove(e.clientX, e.clientY);
        const tm = (e: TouchEvent) => e.touches[0] && onMove(e.touches[0].clientX, e.touches[0].clientY);
        const leave = (e: MouseEvent) => {
          if (!e.relatedTarget) lastMove = 0;
        };
        addEventListener('pointermove', pm, { passive: true });
        addEventListener('touchmove', tm, { passive: true });
        addEventListener('touchstart', tm, { passive: true });
        document.addEventListener('mouseout', leave);
        addEventListener('scroll', readProg, { passive: true });
        addEventListener('resize', size);
        cleanups.push(() => {
          removeEventListener('pointermove', pm);
          removeEventListener('touchmove', tm);
          removeEventListener('touchstart', tm);
          document.removeEventListener('mouseout', leave);
          removeEventListener('scroll', readProg);
          removeEventListener('resize', size);
        });

        let prev = performance.now();
        let last = 0;
        let clock = 20;
        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          if (coarse && now - last < 33) return;
          last = now;
          const dt = Math.min(0.06, (now - prev) / 1000);
          prev = now;
          clock += dt;
          if (now - lastMove > 2800) {
            tx = specC() + W * 0.04 * Math.sin(clock * 0.23);
            ty = H * (0.48 + 0.2 * Math.sin(clock * 0.17 + 1.3));
          }
          const k = 1 - Math.exp(-dt * 7);
          s.mouseX += (tx - s.mouseX) * k;
          s.mouseY += (ty - s.mouseY) * k;
          s.amp += (1 - s.amp) * (1 - Math.exp(-dt * 2.5));
          prog += (progT - prog) * (1 - Math.exp(-dt * 3.5));
          /* the page gets calmer chapter by chapter */
          s.noise = 1 - 0.86 * prog;
          s.cast = prog;
          s.time = clock;
          setLens();
          plate.draw(s);
          sharedLens.x = s.mouseX; sharedLens.y = s.mouseY; sharedLens.r = s.lens * 0.85; sharedLens.amp = s.amp;
          tickEtch();
        };
        const start = () => {
          if (!raf) {
            prev = performance.now();
            raf = requestAnimationFrame(frame);
          }
        };
        const stop = () => {
          cancelAnimationFrame(raf);
          raf = 0;
        };
        const vis = () => (document.hidden ? stop() : start());
        document.addEventListener('visibilitychange', vis);
        cleanups.push(() => document.removeEventListener('visibilitychange', vis), stop);
        start();
      }
      cleanups.push(() => plate.destroy());
    }

    return () => {
      cleanups.forEach((fn) => fn());
      html.classList.remove('p-signal-on');
    };
  }, []);

  const jump = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById(id);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  const toContact = jump('contact');

  return (
    <div className="p-signal" ref={rootRef}>
      <canvas ref={canvasRef} className="sg-plate" aria-hidden="true" />
      <div className="sg-page">
        <i className="sg-rail" aria-hidden="true" />

        <header className="sg-nav">
          <a className="sg-brand" href="#/">{ME.name}</a>
          <nav aria-label="Primary">
            <a href="#/work">Work</a>
            <a href="#/blog">Writing</a>
            <a href="#contact" onClick={toContact}>Contact</a>
          </nav>
        </header>

        <section className="sg-hero">
          <h1 className="sg-name">
            <span>{ME.first}</span>
            <span>{ME.name.split(' ').slice(1).join(' ')}</span>
          </h1>
          <div className="sg-hero-copy">
            <p className="sg-line">{ME.line}</p>
            <p className="sg-sub">{ME.sub}</p>
            <p className="sg-where">{ME.role}. {ME.place}.</p>
            <p className="sg-cta">
              <a href="#contact" onClick={toContact}>Write to me</a>
              <a href="#work" onClick={jump('work')}>See what I built</a>
            </p>
          </div>
          <p className="sg-hint">The lens pulls signal out of the noise. Move across the plate, or touch and drag.</p>
        </section>

        <Row color={HUE.violet} form="past">
          <h2 className="sg-h2">The path</h2>
          <div className="sg-cell" />
        </Row>
        {CHAPTERS.map((c, i) => (
          <Row key={c.id} color={CHAPTER_HUES[i]} form={c.end === null ? 'live' : 'past'}>
            <div className="sg-lc">
              <h3 className="sg-h3">{c.where}</h3>
              <p className="sg-dim">{c.when}</p>
            </div>
            <div className="sg-cell">
              <p className="sg-rt">{c.title}</p>
              <p className="sg-body">{c.text}</p>
            </div>
          </Row>
        ))}

        <Row id="work" color={HUE.green} form="past">
          <h2 className="sg-h2">Things I built</h2>
          <div className="sg-cell sg-legend-cell">
            <ul className="sg-legend">
              <li><i className="sg-k sg-solid" aria-hidden="true" />Solid line: live</li>
              <li><i className="sg-k sg-dash" aria-hidden="true" />Dashed: source is open</li>
              <li><i className="sg-k sg-dbl" aria-hidden="true" />Doubled: write to me</li>
            </ul>
          </div>
        </Row>
        {WORK.map((w, i) => {
          return (
            <Row key={w.slug} color={WORK_HUES[i]} form={workForm(w)}>
              <div className="sg-lc">
                <h3 className="sg-h3">{w.name}</h3>
                <p className="sg-dim">{w.year}. {w.stack.join(', ')}</p>
                {w.fact && w.media && (
                  <p className="sg-fact">
                    <b>{w.fact[0]}</b>
                    <span>{w.fact[1]}</span>
                  </p>
                )}
              </div>
              <div className="sg-cell">
                <p className="sg-rt">{w.line}</p>
                {w.media ? (
                  <EtchPlate src={w.media} label={`${w.name}, in use`} />
                ) : w.fact ? (
                  <EtchPlate text={w.fact[0]} sub={w.fact[1]} label={`${w.fact[0]}, ${w.fact[1]}`} />
                ) : (
                  <EtchPlate text={w.name} label={w.name} />
                )}
                <p className="sg-links">
                  {w.link && <a href={w.link.url} target="_blank" rel="noreferrer">{w.link.label}</a>}
                  {w.page && <a href={`#${w.page}`}>Case study</a>}
                  {w.repo && <a href={w.repo} target="_blank" rel="noreferrer">Source</a>}
                </p>
              </div>
            </Row>
          );
        })}
        <Row color={HUE.green} form="past">
          <div className="sg-lc" />
          <div className="sg-cell">
            <p className="sg-links"><a href="#/work">All work</a></p>
          </div>
        </Row>

        <Row color={HUE.blue} form="past">
          <h2 className="sg-h2">Writing</h2>
          <div className="sg-cell" />
        </Row>
        {POSTS_LIST.map((p, i) => (
          <Row key={p.slug} color={POST_HUES[i % 3]} form="past">
            <div className="sg-lc">
              <p className="sg-dim">{p.displayDate}. {p.read}</p>
            </div>
            <div className="sg-cell">
              <h3 className="sg-rt sg-big"><a href={`#/post/${p.slug}`}>{p.title}</a></h3>
              {p.summary && <p className="sg-body">{p.summary}</p>}
            </div>
          </Row>
        ))}
        <Row color={HUE.blue} form="past">
          <div className="sg-lc" />
          <div className="sg-cell">
            <p className="sg-links"><a href="#/blog">All writing</a></p>
          </div>
        </Row>

        <Row id="contact" color={HUE.sodium} form="sodium">
          <h2 className="sg-h2">Write to me</h2>
          <div className="sg-cell sg-contact">
            <p className="sg-rt">{ME.contactLine}</p>
            <a className="sg-mail" href={`mailto:${ME.email}`}>{ME.email}</a>
            <p className="sg-links">
              {ME.socials.map((s) => (
                <a key={s.key} href={s.url} target="_blank" rel="noreferrer">{s.label}</a>
              ))}
              <a href={ME.resume}>Résumé</a>
            </p>
          </div>
        </Row>

        <footer className="sg-foot">
          <p className="sg-dim">{SITE.year}. {ME.name}. {ME.place}.</p>
        </footer>
      </div>
    </div>
  );
}
