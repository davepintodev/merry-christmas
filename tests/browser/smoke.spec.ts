// The smoke walk, run by both projects (desktop 1280x800, mobile 390x844 with touch): every screen the page reaches
// (the countdown by night and by day, the Christmas Day greeting, the ?perf readout) and every control on it (the
// globe, sound, pause, the readout's restart and, where touch is present, the shake sign). After each step the page
// has no horizontal overflow and no broken image, and Esc leaves no dialog open. fixtures.ts fails the walk on any
// console error, page error or HTTP error.
import { GREETING } from '../../src/countdown/announce.ts';
import { SHAKE_TEXT } from '../../src/page/shake-button.ts';
import { PAUSE_NAME, RESUME_NAME, SOUND_OFF_NAME, SOUND_ON_NAME } from '../../src/shared/copy.ts';
import { expect, type Page, test } from './fixtures.ts';

const SCREENS = [
  ['the countdown at night', '?now=2026-12-01T22:00:00'],
  ['the countdown by day', '?now=2026-12-01T12:00:00'],
  ['the Christmas Day greeting', '?now=2026-12-25T10:00:00'],
  ['the ?perf readout', '?now=2026-12-01T22:00:00&perf'],
] as const;

/** Opens the page and waits until the scene has drawn, when its buttons show. */
async function open(page: Page, search: string): Promise<void> {
  const response = await page.goto(`/${search}`);
  expect(response?.status()).toBe(200);
  await expect(page.locator('button#sound')).toBeVisible();
}

/** No horizontal overflow, no broken image, and Esc leaves no dialog open. */
async function expectClean(page: Page, step: string): Promise<void> {
  const overflow = await page.evaluate(() =>
    [document.documentElement, document.body].map((el) => ({ scroll: el.scrollWidth, client: el.clientWidth })),
  );
  for (const { scroll, client } of overflow) expect(scroll, `${step}: horizontal overflow`).toBeLessThanOrEqual(client);
  const broken = await page.evaluate(() =>
    [...document.images].filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src),
  );
  expect(broken, `${step}: broken images`).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open], [role="dialog"], [role="alertdialog"]'), `${step}: a dialog left open after Esc`).toHaveCount(0);
}

for (const [name, search] of SCREENS) {
  test(`${name} shows whole, with its buttons, and nothing spills or breaks`, async ({ page }) => {
    await open(page, search);
    await expect(page.locator('canvas#countdown')).toBeVisible();
    await expect(page.locator('#globe')).toBeAttached();
    await expect(page.getByRole('button', { name: SOUND_OFF_NAME, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: PAUSE_NAME, exact: true })).toBeVisible();
    await expectClean(page, name);
  });
}

test('the Christmas Day greeting is the countdown text', async ({ page }) => {
  await open(page, '?now=2026-12-25T10:00:00');
  await expect(page.locator('#countdown-text')).toContainText(GREETING);
});

test('every control answers: the globe takes keys, sound and pause toggle and back', async ({ page }) => {
  await open(page, '?now=2026-12-01T22:00:00');

  await page.keyboard.press('Tab');
  await expect(page.locator('#globe')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expectClean(page, 'the globe');

  await page.getByRole('button', { name: SOUND_OFF_NAME, exact: true }).click();
  await expect(page.getByRole('button', { name: SOUND_ON_NAME, exact: true })).toBeVisible();
  await expectClean(page, 'sound on');
  await page.getByRole('button', { name: SOUND_ON_NAME, exact: true }).click();
  await expect(page.getByRole('button', { name: SOUND_OFF_NAME, exact: true })).toBeVisible();

  await page.getByRole('button', { name: PAUSE_NAME, exact: true }).click();
  await expect(page.getByRole('button', { name: RESUME_NAME, exact: true })).toBeVisible();
  await expectClean(page, 'paused');
  await page.getByRole('button', { name: RESUME_NAME, exact: true }).click();
  await expect(page.getByRole('button', { name: PAUSE_NAME, exact: true })).toBeVisible();
  await expectClean(page, 'resumed');
});

test('the readout restart button answers', async ({ page }) => {
  await open(page, '?now=2026-12-01T22:00:00&perf');
  const restart = page.getByRole('button', { name: 'Restart 30 s window' });
  await expect(restart).toBeVisible();
  await restart.click();
  await expectClean(page, 'readout restarted');
});

test('the shake sign shows only with touch, and a tap that is granted takes it away', async ({ page }, testInfo) => {
  // A browser that asks for motion access on a tap, as iOS Safari does.
  await page.addInitScript(() => {
    class Motion extends Event {
      static requestPermission = () => Promise.resolve('granted');
    }
    (window as unknown as { DeviceMotionEvent: unknown }).DeviceMotionEvent = Motion;
  });
  await open(page, '?now=2026-12-01T22:00:00');
  const shake = page.getByRole('button', { name: SHAKE_TEXT, exact: true });
  if (testInfo.project.name !== 'mobile') {
    await expect(shake).toBeHidden();
    return;
  }
  await expect(shake).toBeVisible();
  await expectClean(page, 'the shake sign');
  await shake.tap();
  await expect(shake).toBeHidden();
  await expectClean(page, 'after the shake tap');
});
