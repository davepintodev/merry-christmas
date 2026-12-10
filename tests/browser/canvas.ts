import { masterColours } from '../../art/colours.ts';
import { drawings } from '../../src/shared/art.generated.ts';
import type { Page } from './fixtures.ts';

/** A hash of a canvas's pixels: equal pictures give equal strings. */
export async function picture(page: Page, selector: string): Promise<string> {
  return page.locator(selector).evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data[i]!, 16777619);
    return `${c.width}x${c.height}:${hash >>> 0}`;
  });
}

/** A canvas drawn one pixel to the art pixel, as `#rrggbb` per pixel, or '' where transparent. */
export async function canvasArt(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const out: string[] = [];
    for (let i = 0; i < data.length; i += 4) {
      const hex = [data[i], data[i + 1], data[i + 2]].map((v) => v!.toString(16).padStart(2, '0')).join('');
      out.push(data[i + 3] === 0 ? '' : `#${hex}`);
    }
    return out;
  });
}

/** A sheet drawing as canvasArt reads it. */
export function sheetArt(name: keyof typeof drawings): string[] {
  return Array.from(drawings[name]!.pixels, (n) => (n === 0 ? '' : masterColours[n - 1]!.toLowerCase()));
}
