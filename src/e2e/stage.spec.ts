import { test, expect, type ConsoleMessage, type Page } from '@playwright/test';
import { SITE } from '../config/site';

/* The moving parts, in every browser: the flight into the name, the flight out
   at the close, and the page turn. Where WebGL2 is missing the site falls back
   to ordinary type, and these still have to find the words. */

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
const ready = (page: Page) => page.locator('.p-fable[data-ready]').waitFor();
const scrollTo = async (page: Page, y: number) => {
  await page.evaluate((to) => window.scrollTo(0, to), y);
  await page.waitForTimeout(450);
};
/** distinct colours along the middle of a scene's canvas: 1 means a flat field */
const colours = (page: Page, scene: string) =>
  page.evaluate((sel) => {
    const c = document.querySelector<HTMLCanvasElement>(`${sel} canvas.f-sky`)!;
    const ctx = c.getContext('2d')!;
    const seen = new Set<string>();
    for (let i = 1; i < 40; i++) {
      const d = ctx.getImageData(Math.floor((c.width * i) / 40), Math.floor(c.height * 0.45), 1, 1).data;
      seen.add(`${d[0] >> 4},${d[1] >> 4},${d[2] >> 4}`);
    }
    return seen.size;
  }, scene);

test('the flight goes into the name and lands on the path', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await ready(page);
  const gl = await page.locator('.p-fable').getAttribute('data-gl');
  test.info().annotations.push({ type: 'webgl2', description: gl === '1' ? 'on' : 'fallback type' });
  const pin = await page.evaluate(() => {
    const e = document.querySelector<HTMLElement>('.f-hero')!;
    return { top: e.offsetTop, span: e.offsetHeight - innerHeight };
  });
  if (gl === '1') {
    await page.waitForTimeout(1400);
    expect(await colours(page, '.f-hero'), 'the name is drawn').toBeGreaterThan(1);
    await scrollTo(page, pin.top + pin.span * 0.3);
    expect(await colours(page, '.f-hero'), 'inside the name there are words').toBeGreaterThan(1);
    // the copy has left and the header is out of the way mid-flight
    await expect(page.locator('.f-hd')).toHaveAttribute('data-hide', '');
  }
  await scrollTo(page, pin.top + pin.span);
  const heading = page.getByRole('heading', { name: 'The path so far' });
  await expect(heading).toBeInViewport();
  const top = await heading.evaluate((e) => e.getBoundingClientRect().top / innerHeight);
  expect(top, 'the heading is at its place when the flight ends').toBeLessThan(0.3);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the close comes to rest on the contact details', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await ready(page);
  await scrollTo(page, await page.evaluate(() => document.documentElement.scrollHeight));
  await page.waitForTimeout(600);
  const mail = page.locator('.f-close').getByRole('link', { name: SITE.email });
  await expect(mail).toBeVisible();
  expect(await page.locator('.f-close .f-pin-copy').evaluate((e) => Number(getComputedStyle(e).opacity))).toBeGreaterThan(0.95);
  if ((await page.locator('.p-fable').getAttribute('data-gl')) === '1') expect(await colours(page, '.f-close')).toBeGreaterThan(1);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('a link turns the page and the new page starts at its top', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/work');
  await ready(page);
  await page.locator('a.f-row', { hasText: 'Callwright' }).click();
  await expect(page).toHaveURL(/#\/project\/callwright$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Callwright');
  await ready(page);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // the turn's cover is gone once the page has resolved
  await expect(page.locator('body > canvas')).toHaveCount(0, { timeout: 4000 });
  await page.getByRole('link', { name: SITE.name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SITE.name);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('recordings are muted, inline and have a poster, so they play on phones', async ({ page }) => {
  await page.goto('/#/project/spacelens');
  await ready(page);
  const bad = await page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.muted || !v.hasAttribute('playsinline') || (!v.hidden && !v.poster)).length);
  expect(bad).toBe(0);
});
