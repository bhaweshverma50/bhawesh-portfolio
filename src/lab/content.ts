import { PROJECTS } from '../data/projects';
import { POSTS } from '../data/posts';
import { GENERATED_ORDER } from '../data/posts.generated';
import { SITE, SOCIALS } from '../config/site';

/* Shared copy for every lab prototype. Founder-facing, every fact cleared by
   Bhawesh (Dec 2026). Never add scale claims (events/day, Kafka), internal
   Sanas names, review or inbox numbers. */

export const ME = {
  name: SITE.name,
  first: SITE.firstName,
  role: 'Senior software engineer at Sanas AI',
  place: 'Bangalore, India',
  email: SITE.email,
  resume: SITE.resumeUrl,
  socials: SOCIALS.filter((s) => s.url),
  /** hero line: what he does, for a founder deciding in one screen */
  line: 'I take rough ideas to products people use: voice AI, native Mac apps, AI tools and the backends behind them.',
  /** one quieter line under it */
  sub: 'Real-time speech AI at Sanas by day. My own products the rest of the time.',
  contactLine: 'Have something you want built? Write to me. I reply within a day.',
};

/** The career, in order. A real sequence, so prototypes may number or time it. */
export interface Chapter {
  id: string;
  when: string;
  /** months since Nov 2021, for time-scaled layouts */
  start: number;
  end: number | null; // null = ongoing
  where: string;
  title: string;
  text: string;
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'useready',
    when: '2021 to 2023',
    start: 0,
    end: 24,
    where: 'USEReady',
    title: 'From proof of concept to production in six months',
    text: 'My first job: I took a B2B analytics product from a rough proof of concept to production in six months, then automated the data and licence work around it.',
  },
  {
    id: 'terawe',
    when: '2024',
    start: 26,
    end: 39,
    where: 'Terawe',
    title: 'Answers that cite their sources',
    text: 'Built the pipeline that turns video, audio and documents into something searchable, and chat assistants for ITER and NYPD whose every answer points back to its source.',
  },
  {
    id: 'sanas',
    when: '2025 to now',
    start: 39,
    end: null,
    where: 'Sanas AI',
    title: 'Speech AI that runs live, on real calls',
    text: 'Real-time speech AI: voice agents piloted with customers, call summaries and insights, and a browser extension that brings Sanas noise cancellation and accent translation to any call in the browser.',
  },
];

export interface LabProject {
  slug: string;
  name: string;
  line: string;
  year: string;
  /** who it was for: 'own' products he built for himself or a real client, 'work' at an employer */
  kind: 'own' | 'work';
  stack: string[];
  link?: { label: string; url: string };
  repo?: string;
  /** a real screenshot or recording in /public, when one exists */
  media?: string;
  /** a fact worth setting large, only ones he has published */
  fact?: [string, string];
  /** existing case-study route, when one exists */
  page?: string;
  /** a post about how it was built, as a route like /post/<slug> */
  writeup?: string;
}

const p = (slug: string) => PROJECTS[slug];

/** Ordered for a founder: live and shipped first. */
export const WORK: LabProject[] = [
  {
    slug: 'crochet-shivani',
    name: 'Crochet by Shivani',
    line: 'A live shop for a real handmade brand: catalogue, checkout and payments, invoices, an admin to run it all.',
    year: '2026',
    kind: 'own',
    stack: ['Next.js', 'Supabase', 'Razorpay'],
    link: { label: 'Visit the shop', url: 'https://www.crochetbyshivani.in' },
    page: '/project/crochet-shivani',
    fact: ['Live', 'real orders, real customers'],
  },
  {
    slug: 'callwright',
    name: 'Callwright',
    line: 'Build, run and keep improving AI voice agents: an agent builder, live calls, analytics and quality checks in one place.',
    year: '2026',
    kind: 'own',
    stack: ['TypeScript', 'Python', 'Voice AI'],
    link: { label: 'Open the demo', url: 'https://callwright.bhawesh.dev' },
    repo: 'https://github.com/bhaweshverma50/callwright',
  },
  {
    slug: 'validatyr',
    name: 'Validatyr',
    line: p('validatyr')?.tagline ?? 'Scores app ideas against real competitor reviews before you build.',
    year: '2025',
    kind: 'own',
    stack: ['FastAPI', 'Gemini', 'Flutter'],
    link: { label: 'Try it', url: 'https://validatyr.bhawesh.dev' },
    writeup: '/post/anatomy-of-a-verdict',
    media: '/projects/validatyr/validation-flow.gif',
    page: '/project/validatyr',
    fact: ['0 to 100', 'Opportunity Score in under a minute'],
  },
  {
    slug: 'spacelens',
    name: 'SpaceLens',
    line: 'See where your Mac’s disk space went, and take it back safely, with local AI suggestions.',
    year: '2025',
    kind: 'own',
    stack: ['Swift', 'SwiftUI', 'Ollama'],
    repo: p('spacelens')?.repo,
    link: { label: 'Download', url: 'https://github.com/bhaweshverma50/spacelens/releases/latest' },
    writeup: '/post/mapping-a-million-files',
    media: '/projects/spacelens/explorer-drilldown.gif',
    page: '/project/spacelens',
    fact: ['~30 s', 'to map a full disk'],
  },
  {
    slug: 'perch',
    name: 'Perch',
    line: 'A Dynamic Island for the MacBook notch: now playing, calendar, clipboard and the menu bar items the notch hides.',
    year: '2026',
    kind: 'own',
    stack: ['Swift', 'AppKit'],
    repo: p('perch')?.repo,
    writeup: '/post/teaching-the-notch-to-talk',
    media: '/projects/perch/hero.gif',
    page: '/project/perch',
  },
  {
    slug: 'call-insights-slm',
    name: 'On-device call insights',
    line: 'A small language model distilled to write call summaries and action items on a laptop, no cloud needed.',
    year: '2026',
    kind: 'work',
    stack: ['Qwen3', 'LoRA', 'llama.cpp', 'Electron'],
    fact: ['89%', 'of a frontier model’s quality, 7.6 s per call on an M4 Pro'],
  },
  {
    slug: 'fireglass',
    name: 'Fireglass',
    line: 'A fast Apple TV style home screen for Fire TV, with a phone remote.',
    year: '2026',
    kind: 'own',
    stack: ['Android', 'Kotlin'],
    repo: 'https://github.com/bhaweshverma50/fireglass',
  },
  {
    slug: 'git-switch',
    name: 'Git Switch',
    line: p('git-switch')?.tagline ?? 'Never commit with the wrong email again.',
    year: '2026',
    kind: 'own',
    stack: ['Swift'],
    repo: p('git-switch')?.repo,
    page: '/project/git-switch',
  },
];

export const POSTS_LIST = GENERATED_ORDER.map((s) => POSTS[s]).filter(Boolean).slice(0, 3);

export const PROTOTYPES = [
  { id: 'ascii', label: 'ASCII' },
  { id: 'type', label: 'Kinetic type' },
  { id: 'merge', label: 'Merged' },
  { id: 'fable', label: 'Fable 5.2' },
] as const;
export type PrototypeId = (typeof PROTOTYPES)[number]['id'];
