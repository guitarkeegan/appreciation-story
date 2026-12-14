# appreciation-story

A free website of interactive music lessons for a music appreciation course. `docs/week-1-brief.md` is the source of truth for what to build and in what order. When a decision changes, update the brief in the same commit.

`docs/course-map.md` lists how weeks 2 to 8 plan to reuse each mechanic. Read it before designing a mechanic or a data format. Design for it, but build only what the brief asks for.

## Commands

Use pnpm, not npm.

- `pnpm dev`: local site at `http://localhost:5173/appreciation-story/`. Never start this yourself. Keegan runs it in a separate terminal tab, to always know whether it is running. If you need it and it is not running, ask Keegan to start it.
- `pnpm test`: unit tests
- `pnpm lint`: ESLint, with Solid 2 rules and nesting limits (`eslint.config.js`)
- `pnpm format`: Prettier rewrites every file it covers. `pnpm format:check` reports unformatted files and changes nothing. Markdown is not formatted (`.prettierignore`)
- `pnpm build`: typecheck and build to `dist/`
- `pnpm schema`: writes the published lesson schema, `public/schema/feel-it-v1.json`, from `src/formats/`. Run it after adding a version of the lesson format. `public/agents/lesson-builder.md` states the same limits in words, and tests check both

`typescript` is aliased to TypeScript 6 because ESLint's parser cannot read TypeScript 7 yet. `tsc` is still TypeScript 7, installed as `@typescript/native`. Drop the alias once typescript-eslint supports TypeScript 7.

A pre-commit hook, `.githooks/pre-commit`, formats the staged files and stages them again, so a normal commit does not add unformatted code. `pnpm install` turns it on, and `git commit --no-verify` skips it. It stops the commit when a partly staged file is unformatted: run `pnpm format`, stage the file and commit again. Stage with `git add`, then run `git commit` with no paths: `git commit <path>` leaves a staged change behind that undoes the formatting. Nothing checks formatting in CI.

`.git-blame-ignore-revs` lists the commits that only reformat. GitHub skips them in blame. Merge a PR that holds such a commit with a merge commit: a squash or a rebase gives the commit a new hash, and the listed one then matches nothing. For local `git blame`, run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once per clone.

Prettier is pinned to an exact version because a new release can change its output. Upgrade it on purpose. Commit the reformatted files alone, then add that commit's hash to `.git-blame-ignore-revs` in a second commit.

## Code rules from the brief

- Lesson content and every threshold live in `src/lessons/**/*.json`. Mechanics in `src/mechanics/` hold no content.
- The defaults, fixed values and limits of teacher-made lessons live in `src/formats/`, one file per major version of the lesson format. A file there is frozen once links have been shared: a changed default or scoring rule is a new major version and a new file. See "Lesson builder" in the brief.
- The lesson builder's own settings, such as how many taps make a tempo reading, live in `src/mechanics/feel-it/builder/builder-settings.json`. They tune the tool, not any lesson, so they are not part of a lesson format.
- Scoring is pure logic with unit tests, separate from the screen.
- Input, timing and sound stay in plain TypeScript, outside Solid, as `src/foundation/tap-input.ts`, `src/foundation/tone.ts` and `src/mechanics/play-it/stage.ts` are. They write to the page directly on each frame and tell the screen only what changes its words.
- A mechanic is one entry in `src/mechanics/registry.ts`, its own folder in `src/mechanics/`, and its lesson type in `src/foundation/lesson.ts`. The activity, result and grade pages look mechanics up in the registry and never name one. An entry must be pure to import: it loads its screens only when they are shown.

## Styles

Plain CSS with project tokens. No Tailwind and no CSS-in-JS.

- `src/styles/tokens.css` holds every colour, space, text size, corner radius, border width, opacity and duration. Always use a token for these. If nothing fits, add a token there, not a one-off value in a component.
- A layout size that one rule uses, such as a column width, may stay beside that rule with a comment saying what it is for. A second use makes it a token. A width that draws one shape, such as the ring of the beat light or the stripes of a wrong mark, counts as a layout size.
- Two values are outside the rule: the root font size in `base.css`, which sets what `1rem` is, and sizes inside an SVG drawing, which are in the drawing's own units.
- Before writing a class, check `shared.css` for one that already does the job. Add what differs in the module, as `.picker` in `MapIt.module.css` does on `.text-field`.
- `src/styles/base.css` styles bare elements. `src/styles/shared.css` holds classes that more than one screen uses.
- Styles that one component uses go in a CSS module beside it, such as `FeelIt.module.css`. The components in one folder may share a module in that folder, such as `builder/StepParts.module.css`.
- Every page imports `src/styles/index.css` before anything else, so component styles load after the global ones.
- Build with native elements first: `<button>`, `<input type="range">`, `<dialog>`, `<details>`, the `popover` attribute. Kobalte (`@kobalte/core` 2.x, built for Solid 2) is not installed. Propose it to Keegan only for a widget native HTML cannot cover, and check that component's open Solid 2 issues first.
- Extract a shared component, such as a `Button`, when a second mechanic needs it, not before.

## Solid 2

This is Solid 2, not Solid 1 or React. Before writing components, read these in order:

1. `node_modules/solid-js/skills/solid-2.0/SKILL.md`: the primer. Three core rules and the Solid 1 habits that no longer exist.
2. `node_modules/solid-js/CHEATSHEET.md`: the full reference. Check unfamiliar names against it.

When a dev build prints a `[CODE]` warning, look the code up in `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` and tell Keegan the code, where it comes from and the likely fix. Keegan decides whether to fix it. Do not hide a warning without saying so.

To check reactive behaviour with evidence, use `@solidjs/diagnostics`. See `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`. `pnpm dev` also serves a diagnostics endpoint and prints its address at startup.

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
