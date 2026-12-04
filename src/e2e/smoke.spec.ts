import { test, expect, type ConsoleMessage, type Page } from '@playwright/test';
import { SITE } from '../config/site';

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
const ready = (page: Page) => page.locator('.p-fable[data-ready]').waitFor();

test('home shows the name, what he does and both actions, with no console errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await ready(page);
  await expect(page).toHaveTitle(SITE.name);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SITE.name);
  await expect(page.getByRole('link', { name: 'See the work' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Write to me' }).first()).toBeVisible();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('work lists all eight projects and opens one', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/work');
  await ready(page);
  await expect(page).toHaveTitle(`Work | ${SITE.name}`);
  await expect(page.locator('a.f-row')).toHaveCount(8);
  await page.locator('a.f-row', { hasText: 'SpaceLens' }).click();
  await expect(page).toHaveURL(/#\/project\/spacelens$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SpaceLens');
  await expect(page).toHaveTitle(`SpaceLens | ${SITE.name}`);
  await expect(page.locator('.f-proj-hero video, .f-proj-hero img').first()).toBeAttached();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('writing lists the posts and a post opens in the reader', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/writing');
  await ready(page);
  await expect(page).toHaveTitle(`Writing | ${SITE.name}`);
  const first = page.locator('.f-posts a').first();
  const title = (await first.locator('.f-po-title').innerText()).trim();
  await first.click();
  await expect(page).toHaveURL(/#\/post\//);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.locator('.f-prose p').first()).toBeVisible();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('/blog lands on writing, and an unknown address gets the not-found page', async ({ page }) => {
  await page.goto('/#/blog');
  await expect(page).toHaveURL(/#\/writing$/);
  await page.goto('/#/definitely-not-a-page');
  await ready(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('404');
  await expect(page).toHaveTitle(`Not found | ${SITE.name}`);
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SITE.name);
});

test('contact has the form, the address and the résumé', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/contact');
  await ready(page);
  await expect(page).toHaveTitle(`Contact | ${SITE.name}`);
  await expect(page.getByLabel('What do you want built?')).toBeVisible();
  await expect(page.getByRole('link', { name: SITE.email })).toHaveAttribute('href', `mailto:${SITE.email}`);
  await expect(page.getByRole('link', { name: 'Résumé' })).toHaveAttribute('href', SITE.resumeUrl);
  // sending with nothing written says what is missing instead of posting
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Write a line or two about what you need, then send.')).toBeVisible();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('no page scrolls sideways on a phone', async ({ browser, browserName }) => {
  // Firefox has no mobile emulation; the narrow viewport is what matters here
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...(browserName === 'firefox' ? {} : { isMobile: true }) });
  const page = await ctx.newPage();
  for (const path of ['/', '/#/work', '/#/project/callwright', '/#/writing', '/#/contact']) {
    await page.goto(path);
    await ready(page);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, path).toBe(0);
  }
  await ctx.close();
});
