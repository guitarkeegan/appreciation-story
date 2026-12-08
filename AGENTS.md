# appreciation-story

A free website of interactive music lessons for a music appreciation course. `docs/week-1-brief.md` is the source of truth for what to build and in what order. When a decision changes, update the brief in the same commit.

## Commands

Use pnpm, not npm.

- `pnpm dev`: local site at `http://localhost:5173/appreciation-story/`. Never start this yourself. Keegan runs it in a separate terminal tab, to always know whether it is running. If you need it and it is not running, ask Keegan to start it.
- `pnpm test`: unit tests
- `pnpm lint`: ESLint, with Solid 2 rules and nesting limits (`eslint.config.js`)
- `pnpm build`: typecheck and build to `dist/`

`typescript` is aliased to TypeScript 6 because ESLint's parser cannot read TypeScript 7 yet. `tsc` is still TypeScript 7, installed as `@typescript/native`. Drop the alias once typescript-eslint supports TypeScript 7.

## Code rules from the brief

- Lesson content and every threshold live in `src/lessons/**/*.json`. Mechanics in `src/mechanics/` hold no content.
- Scoring is pure logic with unit tests, separate from the screen.

## Solid 2

This is Solid 2, not Solid 1 or React. Before writing components, read these in order:

1. `node_modules/solid-js/skills/solid-2.0/SKILL.md`: the primer. Three core rules and the Solid 1 habits that no longer exist.
2. `node_modules/solid-js/CHEATSHEET.md`: the full reference. Check unfamiliar names against it.

When a dev build prints a `[CODE]` warning, look the code up in `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` and fix the cause. Never suppress a code.

To check reactive behaviour with evidence, use `@solidjs/diagnostics`. See `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`. `pnpm dev` also serves a diagnostics endpoint and prints its address at startup.

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
