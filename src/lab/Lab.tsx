import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { PROTOTYPES, type PrototypeId } from './content';
import './lab.css';

const VIEWS: Record<PrototypeId, LazyExoticComponent<ComponentType>> = {
  signal: lazy(() => import('./signal')),
  dotmatrix: lazy(() => import('./dotmatrix')),
  ascii: lazy(() => import('./ascii')),
  tape: lazy(() => import('./tape')),
};

/* Prototype lab: /#/lab/<id>. Each prototype is a full home page in its own
   folder; the bar at the bottom switches between them (keys 1 to 4). */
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
