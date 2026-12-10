// XMAS-131 "Wallpaper Engine build": the wallpaper/ folder opened from file://,
// as Wallpaper Engine does. Needs `pnpm run build:wallpaper` first; a missing
// folder fails the tests instead of skipping them.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { picture } from './canvas.ts';
import { expect, type Page, test } from './fixtures.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILE = path.join(ROOT, 'wallpaper', 'index.html');

type Problems = { console: string[]; page: string[]; requests: string[] };

async function open(page: Page): Promise<Problems> {
  if (!existsSync(FILE)) throw new Error(`${FILE} is missing: run \`pnpm run build:wallpaper\` first`);
  const problems: Problems = { console: [], page: [], requests: [] };
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.console.push(msg.text());
  });
  page.on('pageerror', (err) => problems.page.push(err.message));
  page.on('requestfailed', (req) => problems.requests.push(`${req.url()} ${req.failure()?.errorText ?? ''}`));
  // Pretend a browser that needs a tap, so the shake sign has a click to answer.
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w['__asked'] = 0;
    class Fake extends Event {}
    (Fake as unknown as Record<string, unknown>)['requestPermission'] = () => {
      (w['__asked'] as number)++;
      return Promise.resolve('granted');
    };
    w['DeviceMotionEvent'] = Fake;
    w['__downs'] = [] as boolean[];
    window.addEventListener('pointerdown', (e) => (w['__downs'] as boolean[]).push(e.defaultPrevented));
  });
  await page.goto(pathToFileURL(FILE).href);
  await page.waitForFunction(() => performance.getEntriesByName('globe-ready', 'mark').length > 0, null, { timeout: 15_000 });
  return problems;
}

test('the scene loads and draws from file:// with a clean console', async ({ page }) => {
  const problems = await open(page);
  await page.waitForTimeout(500);
  expect(problems).toEqual({ console: [], page: [], requests: [] });
});

test('offers the Wallpaper Engine listener and has no sound or pause button', async ({ page }) => {
  await open(page);
  const kinds = await page.evaluate(() => {
    const l = (window as unknown as { wallpaperPropertyListener: Record<string, unknown> }).wallpaperPropertyListener;
    return ['applyUserProperties', 'applyGeneralProperties', 'setPaused'].map((k) => typeof l[k]);
  });
  expect(kinds).toEqual(['function', 'function', 'function']);
  await expect(page.locator('button#sound')).toHaveCount(0);
  await expect(page.locator('button#pause')).toHaveCount(0);
});

test('the shake sign stays hidden on a mouse-only desktop, and shows and answers clicks when touch is present', async ({
  browser,
  page,
}) => {
  await open(page);
  await expect(page.locator('button#shake')).toBeHidden();

  const context = await browser.newContext({ hasTouch: true });
  const touchPage = await context.newPage();
  await open(touchPage);
  const shake = touchPage.locator('button#shake');
  await expect(shake).toBeVisible();
  await shake.click();
  await expect.poll(() => touchPage.evaluate(() => (window as unknown as { __asked: number }).__asked)).toBe(1);
  await context.close();
});

test('a mouse drag on the scene canvas is taken as a drag', async ({ page }) => {
  await open(page);
  const box = (await page.locator('canvas#scene').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height * 0.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + i * 20, y, { steps: 2 });
  await page.mouse.up();
  expect(await page.evaluate(() => (window as unknown as { __downs: boolean[] }).__downs)).toEqual([true]);
});

for (const [width, height] of [
  [1920, 1080],
  [2560, 1440],
  [3440, 1440],
  [5120, 1440],
] as const) {
  test(`at ${width}x${height} the countdown and the shake sign sit inside the viewport, off its edges`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
    const page = await context.newPage();
    await open(page);
    for (const selector of ['canvas#countdown', 'button#shake']) {
      await expect(page.locator(selector)).toBeVisible();
      const b = (await page.locator(selector).boundingBox())!;
      const label = `${selector} ${JSON.stringify(b)}`;
      expect(b.x, label).toBeGreaterThanOrEqual(1);
      expect(b.y, label).toBeGreaterThanOrEqual(1);
      expect(b.x + b.width, label).toBeLessThanOrEqual(width - 1);
      expect(b.y + b.height, label).toBeLessThanOrEqual(height - 1);
    }
    await context.close();
  });
}

test('the engine turning movement off holds the scene still, and on again moves it', async ({ page }) => {
  // The sky follows the clock while paused, so the page's clock is moved to noon, clear of any phase blend.
  await page.addInitScript(() => {
    const RealDate = Date;
    const skew = new RealDate(2026, 11, 1, 12, 0, 0).getTime() - RealDate.now();
    class NoonDate extends RealDate {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(RealDate.now() + skew);
        else super(...(args as [number]));
      }
      static override now(): number {
        return RealDate.now() + skew;
      }
    }
    (window as unknown as { Date: DateConstructor }).Date = NoonDate as unknown as DateConstructor;
  });
  await open(page);
  const apply = (movement: boolean) =>
    page.evaluate((value) => {
      const l = (window as unknown as { wallpaperPropertyListener: { applyUserProperties(p: unknown): void } }).wallpaperPropertyListener;
      l.applyUserProperties({ movement: { value } });
    }, movement);
  await apply(false);
  await page.waitForTimeout(200);
  const still = await picture(page, 'canvas#scene');
  await page.waitForTimeout(500);
  expect(await picture(page, 'canvas#scene')).toBe(still);
  await apply(true);
  await expect.poll(() => picture(page, 'canvas#scene'), { timeout: 5_000 }).not.toBe(still);
});

test('the engine turning sound on fades the sound in, and off or a pause fades it out', async ({ page }) => {
  // The first gain node the page makes is the master gain every sound passes through.
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createGain;
    const w = window as unknown as { gains: GainNode[] };
    w.gains = [];
    AudioContext.prototype.createGain = function (this: AudioContext) {
      const node = create.call(this);
      w.gains.push(node);
      return node;
    };
  });
  await open(page);
  const call = (method: 'applyUserProperties' | 'setPaused', arg: unknown) =>
    page.evaluate(
      ([m, a]) => {
        const l = (window as unknown as { wallpaperPropertyListener: Record<string, (x: unknown) => void> }).wallpaperPropertyListener;
        l[m as string]!(a);
      },
      [method, arg] as const,
    );
  const level = () => page.evaluate(() => (window as unknown as { gains: GainNode[] }).gains[0]?.gain.value ?? 0);
  expect(await level()).toBe(0);
  await call('applyUserProperties', { sound: { value: true } });
  await expect.poll(level, { timeout: 5_000 }).toBeGreaterThan(0);
  await call('setPaused', true);
  await expect.poll(level, { timeout: 5_000 }).toBe(0);
  await call('setPaused', false);
  await expect.poll(level, { timeout: 5_000 }).toBeGreaterThan(0);
  await call('applyUserProperties', { sound: { value: false } });
  await expect.poll(level, { timeout: 5_000 }).toBe(0);
});
