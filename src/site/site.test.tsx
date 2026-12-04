import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Site } from './index';
import { awayLine } from './bits';
import { ME, WORK } from './data/content';
import { POSTS, POST_ORDER } from '../data/posts';

// The stage is WebGL and scroll work; the router is what is under test here.
vi.mock('./stage', () => ({ mountStage: () => () => {} }));

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Site />
    </MemoryRouter>,
  );
const h1 = () => screen.getByRole('heading', { level: 1 });

beforeEach(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  sessionStorage.clear();
});

describe('routes', () => {
  it('home shows the name and what he does', () => {
    at('/');
    expect(h1()).toHaveTextContent(ME.name);
    expect(screen.getAllByText(ME.line).length).toBeGreaterThan(0);
    expect(document.title).toBe(ME.name);
  });

  it('work lists every project and links each to its page', () => {
    const { container } = at('/work');
    expect(h1()).toHaveTextContent('Things I built');
    const rows = container.querySelectorAll('a.f-row');
    expect(rows).toHaveLength(WORK.length);
    expect(rows[0]).toHaveAttribute('href', `#/project/${WORK[0].slug}`);
    expect(document.title).toBe(`Work | ${ME.name}`);
  });

  it('a project page carries its name, line and title', () => {
    const w = WORK.find((x) => x.slug === 'spacelens')!;
    at('/project/spacelens');
    expect(h1()).toHaveTextContent(w.name);
    expect(screen.getByText(w.line)).toBeInTheDocument();
    expect(document.title).toBe(`${w.name} | ${ME.name}`);
  });

  it('writing lists the posts, and /blog lands there too', async () => {
    const first = POSTS[POST_ORDER[0]];
    const { unmount } = at('/writing');
    expect(h1()).toHaveTextContent('Writing');
    expect(screen.getByText(first.title).closest('a')).toHaveAttribute('href', `#/post/${first.slug}`);
    expect(document.title).toBe(`Writing | ${ME.name}`);
    unmount();
    at('/blog');
    await waitFor(() => expect(h1()).toHaveTextContent('Writing'));
  });

  it('a post opens in the reader, and its body arrives on its own', async () => {
    const post = POSTS[POST_ORDER[0]];
    const { container } = at(`/post/${post.slug}`);
    expect(h1()).toHaveTextContent(post.title);
    await waitFor(() => expect(container.querySelector('.f-prose:not(.f-prose-wait)')?.innerHTML.length).toBeGreaterThan(200));
    expect(document.title).toBe(`${post.title} | ${ME.name}`);
  });

  it('contact has the form and keeps the address visible', () => {
    at('/contact');
    expect(h1()).toHaveTextContent('Write to me');
    expect(screen.getByLabelText('What do you want built?')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: ME.email })).toHaveAttribute('href', `mailto:${ME.email}`);
    expect(document.title).toBe(`Contact | ${ME.name}`);
  });

  it('an unknown address, project or post gets the not-found page', () => {
    for (const path of ['/nope', '/project/not-a-project', '/post/not-a-post']) {
      const { unmount } = at(path);
      expect(h1()).toHaveTextContent('404');
      expect(document.title).toBe(`Not found | ${ME.name}`);
      unmount();
    }
  });

  it('no link points at a route the site does not have', () => {
    const { container } = at('/');
    const inSite = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '').filter((h) => h.startsWith('#'));
    expect(inSite.length).toBeGreaterThan(10);
    for (const h of inSite) expect(h).toMatch(/^#\/($|work$|writing$|contact$|project\/[\w-]+$|post\/[\w-]+$)/);
  });
});

describe('the line a tab shows while you are away', () => {
  it('is short, and never the same twice running', () => {
    let last = '';
    for (let i = 0; i < 200; i++) {
      const line = awayLine(['Callwright is waiting', 'On-device call insights is waiting']);
      expect(line.length).toBeLessThanOrEqual(26);
      expect(line).not.toBe(last);
      last = line;
    }
  });

  it('uses a page line when it fits and falls back to the common ones when it does not', () => {
    const first = () => 0;
    expect(awayLine(['Perch is waiting'], first)).toBe('Perch is waiting');
    expect(awayLine(['On-device call insights is waiting'], first)).not.toContain('On-device');
  });

  it('types the page title back when the visitor returns', async () => {
    at('/work');
    const hidden = vi.spyOn(document, 'hidden', 'get');
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(document.title).not.toBe(`Work | ${ME.name}`));
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(document.title).toBe(`Work | ${ME.name}`));
    hidden.mockRestore();
  });
});
