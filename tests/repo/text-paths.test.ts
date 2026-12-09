// XMAS-385 "Declare text paths for the workflow text lane": AGENTS.md lists, under `## Text paths`, the files
// that hold text people read, so a copy-only PR there goes to the owner and every other PR stays in the code lane.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function textPaths(): string[] {
  const agents = readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
  const section = /^## Text paths\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(agents);
  if (section === null) return [];
  return [...section[1]!.matchAll(/^- `([^`]+)`$/gm)].map((m) => m[1]!);
}

describe('AGENTS.md text paths', () => {
  it('lists the page markup and the spoken copy, each an existing file', () => {
    const paths = textPaths();
    expect(paths).toContain('index.html');
    expect(paths).toContain('src/countdown/announce.ts');
    for (const p of paths) expect(existsSync(path.join(ROOT, p)), p).toBe(true);
  });

  it('keeps code-only files out', () => {
    const paths = textPaths();
    expect(paths.filter((p) => /\.test\.ts$/.test(p) || p.startsWith('src/scene/') || p.startsWith('tools/'))).toEqual([]);
    expect(paths.every((p) => !/[*?[]/.test(p))).toBe(true);
  });
});
