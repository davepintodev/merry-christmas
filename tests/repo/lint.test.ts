// XMAS-397 "Add Biome formatter and linter to pnpm check gate": the gate runs
// `biome check .`, and a formatting or lint violation makes it fail.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { useTempDirs } from '../helpers/temp.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tempDir = useTempDirs('xmas-lint-');

type Pkg = { scripts: Record<string, string> };
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as Pkg;

function biomeCheck(cwd: string, file: string) {
  const bin = path.join(ROOT, 'node_modules', '.bin', 'biome');
  return spawnSync(bin, ['check', file], { cwd, encoding: 'utf8' });
}

function project(source: string): { dir: string; file: string } {
  const dir = tempDir();
  const { vcs: _vcs, $schema: _schema, ...config } = JSON.parse(readFileSync(path.join(ROOT, 'biome.json'), 'utf8'));
  writeFileSync(path.join(dir, 'biome.json'), JSON.stringify(config));
  mkdirSync(path.join(dir, 'src'));
  const file = path.join('src', 'sample.ts');
  writeFileSync(path.join(dir, file), source);
  return { dir, file };
}

describe('Biome in the gate', () => {
  it('runs `biome check .` as the lint script, first in the gate', () => {
    expect(pkg.scripts['lint']).toBe('biome check .');
    expect(pkg.scripts['format']).toContain('biome');
    expect(pkg.scripts['check']).toMatch(/^pnpm run lint && /);
  });

  it('passes a clean file', () => {
    const { dir, file } = project('export const answer = 42;\n');
    expect(biomeCheck(dir, file).status).toBe(0);
  });

  it('fails and reports a formatting violation', () => {
    const { dir, file } = project('export const answer   =   "42";\n');
    const run = biomeCheck(dir, file);
    expect(run.status).not.toBe(0);
    expect(run.stdout + run.stderr).toContain('format');
  });

  it('fails and reports a lint violation', () => {
    const { dir, file } = project('export const answer = 42;\ndebugger;\n');
    const run = biomeCheck(dir, file);
    expect(run.status).not.toBe(0);
    expect(run.stdout + run.stderr).toContain('noDebugger');
  });

  it('leaves generated files and the wallpaper build out of the check', () => {
    const { dir } = project('export const a=1\n');
    mkdirSync(path.join(dir, 'wallpaper'));
    writeFileSync(path.join(dir, 'wallpaper', 'x.ts'), 'export const   b = 1\n');
    writeFileSync(path.join(dir, 'src', 'art.generated.ts'), 'export const   c = 1\n');
    const run = spawnSync(path.join(ROOT, 'node_modules', '.bin', 'biome'), ['check', 'wallpaper', 'src/art.generated.ts'], {
      cwd: dir,
      encoding: 'utf8',
    });
    expect(run.status).not.toBe(0);
    expect(run.stdout + run.stderr).not.toMatch(/Formatter would have printed/);
  });
});
