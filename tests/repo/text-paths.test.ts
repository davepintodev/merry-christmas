// XMAS-385 "Declare text paths for the workflow text lane": AGENTS.md lists, under `## Text paths`, the files
// that hold text people read, so a copy-only PR there goes to the owner and every other PR stays in the code lane.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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

function trackedFiles(): string[] {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => f !== '');
}

function globToRegExp(glob: string): RegExp {
  const body = glob.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*\*\//g, '(?:.*/)?').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
  return new RegExp(`^${body}$`);
}

const matches = (glob: string, file: string): boolean => globToRegExp(glob).test(file);

const COPY = [
  'UNTIL CHRISTMAS',
  'DAYS',
  'HRS',
  'MIN',
  'SEC',
  'TAP TO SHAKE',
  'Pause the movement',
  'Resume the movement',
  'Sound is on. Turn sound off',
  'Sound is off. Turn sound on',
];

describe('AGENTS.md text paths', () => {
  it('lists the page markup and the copy files, each matching a tracked file', () => {
    const paths = textPaths();
    expect(paths).toContain('index.html');
    expect(paths).toContain('src/countdown/announce.ts');
    expect(paths).toContain('src/shared/copy.ts');
    const files = trackedFiles();
    for (const p of paths) expect(files.some((f) => matches(p, f)), p).toBe(true);
  });

  it('keeps test, scene and tool files out', () => {
    const files = trackedFiles();
    const listed = files.filter((f) => textPaths().some((p) => matches(p, f)));
    expect(listed.filter((f) => /\.test\.ts$/.test(f) || f.startsWith('src/scene/') || f.startsWith('tools/'))).toEqual([]);
  });

  it('holds every drawn or spoken string in a listed file, so a code file never carries copy', () => {
    const paths = textPaths();
    const code = trackedFiles().filter(
      (f) => /^src\/.*\.ts$/.test(f) && !/\.test\.ts$/.test(f) && !paths.some((p) => matches(p, f)),
    );
    const carrying = code.filter((f) => {
      const text = readFileSync(path.join(ROOT, f), 'utf8');
      return COPY.some((s) => text.includes(`'${s}'`));
    });
    expect(carrying).toEqual([]);
  });
});
