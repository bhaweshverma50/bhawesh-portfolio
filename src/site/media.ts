import { ASSETS } from './data/assets';
import { NATIVE_ASSETS } from './data/assets-native';
import { POSTER_ASSETS } from './data/assets-posters';
import { VALIDATYR_ASSETS } from './data/assets-validatyr';
import { FIREGLASS_ASSETS } from './data/assets-fireglass';

/* Media for each project, picked by file name from the capture manifests.
   Anything a manifest does not list is skipped, so a project with nothing
   captured yet falls back to its type plate instead of a broken frame. */

export interface Shot {
  kind: 'still' | 'video';
  /** image shown (the poster for a video) */
  src: string;
  src2x?: string;
  mp4?: string;
  webm?: string;
  w: number;
  h: number;
  label: string;
}

interface Still { src: string; w: number; h: number; label: string }
interface Video { mp4: string; webm: string; poster: string; w: number; h: number; label: string }
type Book = Record<string, { stills: readonly Still[]; videos: readonly Video[] }>;
const BOOKS: Book[] = [ASSETS, NATIVE_ASSETS, POSTER_ASSETS, VALIDATYR_ASSETS, FIREGLASS_ASSETS];
/** some projects are captured under more than one manifest key */
const ALSO: Record<string, string[]> = { validatyr: ['validatyr-app'] };

const tidy = (s: string) => s.replace(/\s*\((mobile|2x)\)/gi, '');

function find(slug: string, file: string): Shot | null {
  for (const book of BOOKS) for (const key of [slug, ...(ALSO[slug] ?? [])]) {
    const b = book[key];
    if (!b) continue;
    const v = b.videos.find((x) => x.mp4.endsWith(`/${file}.mp4`));
    if (v) return { kind: 'video', src: v.poster, mp4: v.mp4, webm: v.webm, w: v.w, h: v.h, label: tidy(v.label) };
    const s = b.stills.find((x) => x.src.endsWith(`/${file}.webp`));
    if (s) {
      const hi = b.stills.find((x) => x.src.endsWith(`/${file}-2x.webp`));
      return { kind: 'still', src: s.src, src2x: hi?.src, w: s.w, h: s.h, label: tidy(s.label) };
    }
  }
  return null;
}

const list = (slug: string, files: string[]) => files.map((f) => find(slug, f)).filter((x): x is Shot => !!x);

interface Plan { wide: string[]; narrow?: string[]; narrowAspect?: number }

const PLAN: Record<string, Plan> = {
  'crochet-shivani': {
    wide: ['home-to-shop-desktop', 'shop-desktop', 'product-desktop', 'custom-order-desktop', 'community-desktop', 'home-scroll-mobile'],
    narrow: ['home-scroll-mobile', 'shop-mobile', 'product-mobile', 'custom-order-mobile', 'home-to-shop-desktop'],
    narrowAspect: 4 / 5,
  },
  callwright: {
    wide: ['app-tour-desktop', 'app-dashboard-desktop', 'app-agent-builder-desktop', 'app-flow-builder-desktop', 'app-call-live-desktop', 'app-quality-calibration-desktop', 'home-hero-desktop'],
    narrow: ['app-tour-desktop', 'app-dashboard-desktop', 'app-agent-builder-desktop', 'app-call-live-desktop', 'home-hero-desktop'],
  },
  validatyr: {
    wide: ['sample-report-desktop', 'home-hero-desktop', 'run', 'report-score', 'live-competitors', 'report-dimensions'],
    narrow: ['run', 'report-score', 'live-competitors', 'report-dimensions', 'sample-report-desktop'],
    narrowAspect: 4 / 5,
  },
  spacelens: { wide: ['scan-drilldown', 'explorer', 'drilldown', 'cleanup-review'] },
  perch: { wide: ['loop', 'poster-landscape'] },
  'call-insights-slm': { wide: ['live-to-summary', 'live-transcript', 'post-call-summary'] },
  fireglass: {
    wide: ['tv-home-wallpaper', 'colour', 'tv-home-minimal', 'tv-lights', 'tv-customise-home', 'tv-screensaver-clock', 'phone-remote'],
    narrow: ['tv-home-wallpaper', 'colour', 'tv-home-minimal', 'tv-lights', 'phone-remote'],
  },
  'git-switch': { wide: ['main-window', 'menu-popover', 'poster-landscape'] },
};

export interface MediaSet { shots: Shot[]; aspect: number }

export function mediaFor(slug: string, narrow: boolean): MediaSet {
  const plan = PLAN[slug];
  if (!plan) return { shots: [], aspect: 16 / 10 };
  const wide = list(slug, plan.wide);
  const small = narrow && plan.narrow ? list(slug, plan.narrow) : [];
  const shots = small.length ? small : wide;
  if (!shots.length) return { shots, aspect: narrow ? 4 / 3 : 21 / 9 };
  const first = shots[0];
  const aspect = small.length && plan.narrowAspect ? plan.narrowAspect : first.w / first.h;
  return { shots, aspect };
}

/* Everything captured for one project, for its own page: recordings first,
   then desktop screens, then phone screens. Double-density copies and the
   two Fireglass captures that show other people's show artwork stay out. */
const SKIP = /-2x\.webp$|poster-portrait|tv-home-featured|fireglass\/home\.mp4/;

export function galleryFor(slug: string): Shot[] {
  const out: Shot[] = [];
  const seen = new Set<string>();
  const add = (s: Shot) => {
    if (seen.has(s.src) || SKIP.test(s.src) || SKIP.test(s.mp4 ?? '')) return;
    seen.add(s.src);
    out.push(s);
  };
  for (const book of BOOKS) for (const key of [slug, ...(ALSO[slug] ?? [])]) {
    const b = book[key];
    if (!b) continue;
    b.videos.forEach((v) => add({ kind: 'video', src: v.poster, mp4: v.mp4, webm: v.webm, w: v.w, h: v.h, label: tidy(v.label) }));
    b.stills.forEach((x) => {
      const hi = b.stills.find((y) => y.src === x.src.replace(/\.webp$/, '-2x.webp'));
      add({ kind: 'still', src: x.src, src2x: hi?.src, w: x.w, h: x.h, label: tidy(x.label) });
    });
  }
  const rank = (s: Shot) => (s.kind === 'video' ? 0 : 1) + (s.w < s.h ? 2 : 0);
  return out.sort((a, b) => rank(a) - rank(b));
}
