import { useEffect, useLayoutEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { WORK } from '../content';
import { POSTS } from '../../data/posts';
import { Home } from './home';
import { PostPage, ProjectPage, WorkPage, WritingPage } from './pages';
import './fable.css';

const FONTS = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap';

/* The prototype is a small site of its own: the home page, all the work, one
   page per project, the writing and a reader. Every link stays inside it. */
export default function Fable() {
  const sub = useParams()['*'] ?? '';
  const [kind, slug] = sub.split('/').filter(Boolean);
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 820px)').matches);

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

  // every page starts at its top
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [sub]);

  if (!kind) return <Home narrow={narrow} />;
  if (kind === 'work') return <WorkPage narrow={narrow} />;
  if (kind === 'writing') return <WritingPage narrow={narrow} />;
  if (kind === 'project' && WORK.some((w) => w.slug === slug)) return <ProjectPage slug={slug} narrow={narrow} />;
  if (kind === 'post' && POSTS[slug]) return <PostPage slug={slug} narrow={narrow} />;
  return <Navigate to="/lab/fable" replace />;
}
