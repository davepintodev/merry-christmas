# AGENTS.md

Guidance for agents working in this repository. Everything here is public:
keep secrets, tokens, addresses, hostnames, home paths and machine names out
of every file.

## Specs

- XMAS-21 "Build-ready spec for the Christmas countdown site", in
  the private plan folder's `spec.md`: TypeScript in strict mode, Vite, Vitest and
  Playwright, driven by pnpm. No rendering library and no web font. Layout:
  `index.html`, `src/countdown/`, `src/scene/`, `src/page/`, `src/shared/`,
  `art/sheets/`, `art/colours.ts`, `tools/`, `tests/frames/`,
  `tests/browser/`, `tests/repo/`.
- XMAS-16 "Glossary for the Christmas countdown site", in the same file under
  `## Glossary`: shared names for the countdown domain; it grows as features
  land.
- Art: every sheet is drawn to the rules in [art/STYLE.md](art/STYLE.md); the
  object list with each drawing's sheet, name and size is
  [art/objects.ts](art/objects.ts).

## Gate

`pnpm check`, from the repo root. It must pass before every PR. It runs the commands below. A fresh checkout needs `pnpm install --frozen-lockfile` first.

## Commands

- `pnpm check` — full gate. It runs, in order, chained with `&&`:
  `pnpm run lint`, `pnpm run typecheck`, `pnpm run test:unit`, `pnpm run build`,
  `pnpm run build:wallpaper`, `pnpm run check:caps`, `pnpm run test:e2e`.
- `pnpm run lint` — `biome check .`; Biome formats and lints `.ts` and `.json` (config in `biome.json`, generated files and `wallpaper/` excluded). `pnpm run format` applies its fixes.
- `pnpm run typecheck` — `tsc --noEmit`.
- `pnpm run test:unit` — `vitest run`.
- `pnpm run build` — `pnpm run build:art` then `vite build`.
- `pnpm run build:wallpaper` — `pnpm run build:art` then `node tools/build-wallpaper.ts`;
  writes the gitignored `wallpaper/` folder (one `index.html`, `project.json`,
  `preview.png`) that Wallpaper Engine opens as a Web wallpaper.
- `pnpm run build:art` — `node tools/build-art.ts`; packs the sheets named in
  `art/sheets.ts` into `src/shared/art.generated.ts`, the font-only
  `src/shared/font.generated.ts` and `art/xmas.gpl`.
- `pnpm run check:caps` — `node tools/check-caps.ts`; prints Brotli bytes per
  download cap and fails on any cap that is passed.
- `pnpm run test:e2e` — `playwright test`; it serves the built page with
  `vite preview` via the Playwright web server. Projects: `desktop`
  (1280x800, every spec) and `mobile` (390x844, touch, `smoke.spec.ts`).
  Specs import `test` and `expect` from `tests/browser/fixtures.ts`, which
  fails a test on any `console.error`, page error or HTTP >= 400; a test that
  breaks something on purpose names it with `allowProblem(/pattern/)`.
  `smoke.spec.ts` walks every screen and control at both widths: a new
  screen, dialog or control gets a step there.
- `pnpm dev` — Vite dev server. Set `HOST` to choose the bind address;
  unset stays on loopback.

## Visual work

- Visual work is checked on a live dev prototype, not on screenshots. Before
  asking the owner to review anything visual (art, colours, layout, text),
  start the dev server on a network address (`HOST=<address> pnpm dev`; see the
  commands above) with the change in it, and open that page yourself in a
  wide and a phone-width view, in every phase. Fix what you see (clipping,
  touching edges, wrong colours, stale or error banners, old and new mixed up)
  before asking. Give the owner the live address, and say in the hand-back what
  you checked and what you found and fixed.

## Dev tools

- Owner-only dev tools (art review page, phone reporter, lab scripts) live in the gitignored `.dev/` folder, never in tracked files, and run with `node .dev/...`, not package.json scripts. Build and test tooling the project itself needs stays tracked.
- Art rounds: read `.dev/review/AGENTS.md` first. Read verdicts with `node .dev/review/status.ts` (exit 0 only when every picture is approved for its current version), never by asking the owner to paste a result.

## Performance work

- Collect real-phone data first, with the `.dev/launch/serve.mjs` reporter: it receives the phone's `?perf` readout once a second, so the owner only opens a link. Only then find the cause, then fix; no guessing.
- The lab (desktop Chromium, no GPU) is not comparable to a phone: it showed 60 fps where the reference phone ran 23-40 fps.

## Golden test file
New unit tests follow `src/page/loop-observer.test.ts`: a hand-written fake that implements the real interface, a clock the test drives, and no `vi.mock`. Run one file with `pnpm vitest run <file> --reporter=dot --bail=1`.
