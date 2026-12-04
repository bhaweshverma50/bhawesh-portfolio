import { useEffect, useLayoutEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigationType, useParams } from 'react-router-dom';
import { WORK } from './data/content';
import { POSTS } from '../data/posts';
import { Home } from './home';
import { ContactPage } from './contact';
import { NotFound, PostPage, ProjectPage, WorkPage, WritingPage } from './pages';
import './site.css';

const NARROW = '(max-width: 820px)';

function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches);
  useEffect(() => {
    const mq = matchMedia(NARROW);
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return narrow;
}

/* The browser's own scroll restoration runs before a client-rendered page has
   its height, so it lands in the wrong place and then jumps. Here every page
   keeps its own position: a new page starts at the top, and a reload or the
   back button returns to where that page was left, once it is laid out. */
function useScrollMemory() {
  const { pathname } = useLocation();
  const how = useNavigationType();
  useLayoutEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const key = `scroll:${pathname}`;
    let saved = 0;
    try {
      saved = how === 'POP' ? Number(sessionStorage.getItem(key)) || 0 : 0;
    } catch {
      /* storage can be blocked; the page then simply starts at the top */
    }
    window.scrollTo(0, saved);
    const keep = () => {
      try {
        sessionStorage.setItem(key, String(Math.round(scrollY)));
      } catch {
        /* see above */
      }
    };
    let t = 0;
    const onScroll = () => {
      clearTimeout(t);
      t = window.setTimeout(keep, 140);
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('pagehide', keep);
    return () => {
      clearTimeout(t);
      removeEventListener('scroll', onScroll);
      removeEventListener('pagehide', keep);
    };
  }, [pathname, how]);
}

function ProjectRoute({ narrow }: { narrow: boolean }) {
  const { slug = '' } = useParams();
  return WORK.some((w) => w.slug === slug) ? <ProjectPage slug={slug} narrow={narrow} /> : <NotFound narrow={narrow} />;
}

function PostRoute({ narrow }: { narrow: boolean }) {
  const { slug = '' } = useParams();
  return POSTS[slug] ? <PostPage slug={slug} narrow={narrow} /> : <NotFound narrow={narrow} />;
}

/* The whole site: home, all the work, a page per project, the writing, a
   reader, contact, and a page for addresses that lead nowhere. */
export function Site() {
  const narrow = useNarrow();
  useScrollMemory();
  return (
    <Routes>
      <Route path="/" element={<Home narrow={narrow} />} />
      <Route path="/work" element={<WorkPage narrow={narrow} />} />
      <Route path="/project/:slug" element={<ProjectRoute narrow={narrow} />} />
      <Route path="/writing" element={<WritingPage narrow={narrow} />} />
      <Route path="/blog" element={<Navigate to="/writing" replace />} />
      <Route path="/post/:slug" element={<PostRoute narrow={narrow} />} />
      <Route path="/contact" element={<ContactPage narrow={narrow} />} />
      <Route path="*" element={<NotFound narrow={narrow} />} />
    </Routes>
  );
}
