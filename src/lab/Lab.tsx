import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { PROTOTYPES, type PrototypeId } from './content';
import './lab.css';

const VIEWS: Record<PrototypeId, LazyExoticComponent<ComponentType>> = {
  signal: lazy(() => import('./signal')),
  dotmatrix: lazy(() => import('./dotmatrix')),
  ascii: lazy(() => import('./ascii')),
  tape: lazy(() => import('./tape')),
  type: lazy(() => import('./type')),
  merge: lazy(() => import('./merge')),
};

/* Tab title per prototype: the page's name while you're here, a line in the
   prototype's own voice typed out with a block cursor while you're away. */
const TITLES: Record<PrototypeId, { here: string; away: string }> = {
  signal: { here: 'Bhawesh Verma, signal', away: 'noise floor rising, come back' },
  dotmatrix: { here: 'Bhawesh Verma, departures', away: 'BOARD PAUSED. NEXT: YOU' },
  ascii: { here: 'bhawesh verma.txt', away: 'printer idle, waiting for you' },
  tape: { here: 'Bhawesh Verma, side A', away: 'tape paused, press play' },
  type: { here: 'Bhawesh Verma', away: 'the type stopped moving' },
  merge: { here: 'bhawesh verma', away: 'print paused, come back' },
};

function useTabTitle(id: PrototypeId | undefined) {
  useEffect(() => {
    if (!id) return;
    const t = TITLES[id];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer = 0;
    // ponytail: background tabs throttle timers to ~1/s, so the away line types slowly; that reads as intended
    const type = (text: string, cursor: boolean) => {
      clearInterval(timer);
      if (reduce) return void (document.title = text);
      let i = 0;
      timer = window.setInterval(() => {
        i = Math.min(text.length, i + 2);
        const blink = cursor && Math.floor(Date.now() / 500) % 2 === 0 ? ' █' : '';
        document.title = text.slice(0, i) + (i < text.length || cursor ? blink : '');
        if (i >= text.length && !cursor) clearInterval(timer);
      }, 60);
    };
    const onVis = () => (document.hidden ? type(t.away, true) : type(t.here, false));
    document.title = t.here;
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [id]);
}

/* Prototype lab: /#/lab/<id>. Each prototype is a full home page in its own
   folder; the bar at the bottom switches between them (keys 1 to 6). */
export function Lab() {
  const { id } = useParams();
  const nav = useNavigate();
  const current = PROTOTYPES.find((x) => x.id === id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,select')) return;
      const n = Number(e.key);
      if (n >= 1 && n <= PROTOTYPES.length) nav(`/lab/${PROTOTYPES[n - 1].id}`);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [nav]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useTabTitle(current?.id);

  if (!current) return <Navigate to={`/lab/${PROTOTYPES[0].id}`} replace />;
  const View = VIEWS[current.id];

  return (
    <>
      <Suspense fallback={null}>
        <View key={current.id} />
      </Suspense>
      <nav className="lab-bar" aria-label="Prototypes">
        {PROTOTYPES.map((x, i) => (
          <Link key={x.id} to={`/lab/${x.id}`} aria-current={x.id === current.id ? 'page' : undefined}>
            <kbd>{i + 1}</kbd>
            {x.label}
          </Link>
        ))}
        <a href="#/" className="lab-exit">Current site</a>
      </nav>
    </>
  );
}
