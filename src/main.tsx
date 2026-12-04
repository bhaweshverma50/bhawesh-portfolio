import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { Site } from './site';

/* Nothing is laid out before the typeface is in hand. The face is preloaded
   from index.html, so this is usually a few milliseconds; in exchange no
   heading is ever measured, wrapped or animated in a fallback font and then
   moved when the real one lands. A slow network gets a short hold on the
   site's own colour, never a page that re-wraps under the reader. */
function faceReady(): Promise<unknown> {
  if (!document.fonts?.load) return Promise.resolve();
  const want = ['900 1em Archivo', '500 1em Archivo'];
  const loaded = Promise.all(want.map((f) => document.fonts.load(f))).then(() => document.fonts.ready);
  return Promise.race([loaded, new Promise((r) => setTimeout(r, 4000))]).catch(() => undefined);
}

void faceReady().then(() => {
  ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <HashRouter>
      <Site />
    </HashRouter>,
  );
});
