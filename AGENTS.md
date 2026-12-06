# appreciation-story

A free website of interactive music lessons for a music appreciation course. `docs/week-1-brief.md` is the source of truth for what to build and in what order. When a decision changes, update the brief in the same commit.

## Commands

Use pnpm, not npm.

- `pnpm dev`: local site at `http://localhost:5173/appreciation-story/`
- `pnpm test`: unit tests
- `pnpm build`: typecheck and build to `dist/`

## Code rules from the brief

- Lesson content and every threshold live in `src/lessons/**/*.json`. Mechanics in `src/mechanics/` hold no content.
- Scoring is pure logic with unit tests, separate from the screen.
- This is Solid 2, not Solid 1 or React. Read `node_modules/solid-js/CHEATSHEET.md` before writing components.

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
