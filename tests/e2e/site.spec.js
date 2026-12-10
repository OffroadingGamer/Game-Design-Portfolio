import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const content = JSON.parse(readFileSync(new URL('../../src/content/content.json', import.meta.url), 'utf-8'));
const levels = content.worlds.flatMap((w) => w.levels);

function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

test('intro identifies who and what in the first viewport, before 3D', async ({ page }) => {
  await page.route('**/world-*.js', (r) => new Promise(() => {})); // never deliver the 3D chunk
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  const name = page.locator('#intro-name');
  await expect(name).toBeInViewport();
  await expect(name).toHaveText(/puneet\s*pandit/i);
  await expect(page.locator('.role-tag')).toHaveText(content.identity.headline);
  await expect(page.locator('.role-tag')).toBeInViewport();
  await expect(page.locator('.pitch')).toBeInViewport();
  for (const w of content.worlds) await expect(page.locator(`.cta-row [data-world="${w.id}"]`)).toBeVisible();
});

test('both worlds list their levels and every level opens a full briefing', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('./');
  for (const w of content.worlds) {
    await expect(page.locator(`#world-${w.id} .level-card`)).toHaveCount(w.levels.length);
  }
  for (const slug of levels) {
    const p = content.projects[slug];
    await page.locator(`.level-card[data-level="${slug}"]`).click();
    const dlg = page.locator('#panel-dialog');
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('.panel-h')).toHaveText(p.title);
    await expect(dlg.locator('.beat')).toHaveCount(p.beats.length);
    await expect(page).toHaveURL(new RegExp(`#/level/${slug}$`));
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
  }
  expect(errors).toEqual([]);
});

test('deep link opens the breakdown directly', async ({ page }) => {
  const slug = content.worlds.find((w) => w.kind === 'breakdown').levels[0];
  await page.goto(`./#/level/${slug}`);
  await expect(page.locator('#panel-dialog .panel-h')).toHaveText(content.projects[slug].title);
});

test('HUD menus open their panels', async ({ page }) => {
  await page.goto('./');
  for (const id of ['character', 'skills', 'achievements', 'contact']) {
    await page.locator(`.hud [data-open="menu/${id}"]`).click();
    await expect(page.locator(`#panel-dialog [data-panel="menu/${id}"]`)).toBeVisible();
    await page.locator('#panel-dialog [data-close]').click();
    await expect(page.locator('#panel-dialog')).toBeHidden();
  }
  await page.locator('.hud [data-open="menu/achievements"]').click();
  await expect(page.locator('#panel-dialog .medal-item')).toHaveCount(content.education.length);
});

test('keyboard only: tab to a level, arrow to the next, Enter opens', async ({ page }) => {
  await page.goto('./');
  await page.locator('.level-card').first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.level-card').nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel-dialog')).toBeHidden();
});

test('3D map boots without errors', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/webgl/, { timeout: 15_000 });
  await expect(page.locator('.map-label')).toHaveCount(levels.length);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/shot-${test.info().project.name}-intro.png` });
  await page.locator('#world-games').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `test-results/shot-${test.info().project.name}-games.png` });
  await page.locator('.level-card').first().click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/shot-${test.info().project.name}-briefing.png` });
  expect(errors).toEqual([]);
});

test.describe('fallbacks', () => {
  test('no WebGL: 2D map and all content still work', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('./?no3d');
    await expect(page.locator('html')).toHaveClass(/no-webgl/);
    await page.locator('.level-card').first().click();
    await expect(page.locator('#panel-dialog')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test.describe('no JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('every panel is readable in the page', async ({ page }) => {
      await page.goto('./');
      await expect(page.locator('#intro-name')).toBeVisible();
      for (const slug of levels) await expect(page.locator(`#panel-level-${slug} .panel-h`)).toBeVisible();
      await expect(page.locator('#panel-menu-skills')).toBeVisible();
      await expect(page.locator('#panel-menu-contact')).toBeVisible();
    });
  });
});
