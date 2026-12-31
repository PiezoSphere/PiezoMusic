# AGENTS.md — PiezoMusic

## Agent framework

- **Broker coordination:** Read the assigned task and lane from the broker before editing. If the task or lane is missing or ambiguous, ask the broker before editing.
- **Reporting:** Ask questions through the broker/Slack thread. Report final status as `DONE:`, `QUESTION:`, or `FAILED:`. Do not exit or close yourself; the broker owns lifecycle and cleanup.
- **Git/worktrees:** Keep `main` on `main`. Do feature work in a git worktree. The broker owns session/worktree closure and cleanup.
- **Delivery loop:** local tests → critical review with the configured `role-adverserial-reviewer` → fix → rerun tests → merge to `main` → monitor CI → production smoke test.
- **Project rules:** Follow the project-specific lane and gate rules below; never weaken tests or gates.

## Project specific

Reference documentation: `README.md`, `Docs/SPEC.md`, `Docs/DESIGN.md`, `Docs/DECISIONS.md`, `.agents/product-marketing.md`.

Read this before changing anything. `Docs/SPEC.md`, `Docs/DESIGN.md` and
`Docs/DECISIONS.md` are the authority; this file is the working agreement for
agents. Where the ancestor portal (PochiGames) and `Docs/DESIGN.md` disagree on a
shared token, the ancestor wins.

### Ownership gate

This repository is worked by two lanes at once.

- **This lane (portal)** owns everything except the four paths below.
- **The music lane** owns `vendor/`, `songs/`, `tools/music/` and `audio-out/`.
  Do not create, edit or delete anything there, and do not run its tools.

Commit only your lane's files, and never `git commit`/`git push` when the task
says the lead commits.

### Hard rules

- Node >= 22.13 (`.nvmrc` pins 22.13), npm only, non-interactive. No new runtime dependency: the client
  is vanilla TypeScript. No React/Vue/Svelte, no Tailwind, no CSS framework.
- Static output only (ADR-001). Every page is pre-rendered; no server in v1.
- CSP is `script-src 'self'` and `style-src 'self'`, no `'unsafe-inline'`. So:
  no inline `<style>`, no inline `<script>`, no `style="..."` attribute, no
  `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write`/`eval`/`new
  Function`. `npm run lint` enforces this, and `npm run check:budgets` re-checks
  the built HTML.
- Design system: tokens are the ancestor's real values. No box shadows, no
  gradients, no filters, no ink outline on the card body, 3px white edge on the
  sleeve art, 3px focus ring at 2px offset, tilt within ±1°, and a global
  reduced-motion switch.
- Audio: one `<audio>` element, `preload="none"`, no autoplay, nothing requested
  from a third party before the first Play tap.
- `content/tracks/<slug>.json` is the only place a track is described. The file
  name is the slug. Do not add fields to `shared/tracks.ts` without adding the
  matching rule to `portal/src/content.config.ts` and a test — the two are
  deliberately separate so a bad file fails in three places.

### Gates (all must pass, in this order)

```bash
npm run typecheck && npm run lint && npm run check:names && npm run check:embeds && npm run check:covers
npm run build && npm test && npm run check:budgets
```

Build before test, matching `.github/workflows/ci.yml`: several gates (dead links,
budgets, page assertions, `_headers`, sitemap, Open Graph card) read
`portal/dist`, and a test that silently skips on a clean checkout never runs in CI.

Do not weaken a gate to make a change land. If a budget breaks, the change is
usually too big.

### Open decisions

- A3 (launch language) is **resolved/amended by ADR-023 and shipped in the
  portal**: Phase 1 adds nine static locale-prefixed locales (top-10 total
  speakers) around the unchanged English root, with English-authoritative trust
  pages (plus a visible localized English-only notice), system font fallback, no
  `/en/` routes, and no locale persistence or redirect. Keep `titleLocal`
  optional and unrendered. The wave-1 dictionaries/helpers (`shared/i18n/`) and
  the wave-2 portal integration (localized routes under `portal/src/pages/[locale]/`,
  shared views, language switcher, RTL, localized metadata/hreflang/sitemap,
  runtime payload) are both in the tree. Translations are agent-authored drafts
  pending native-speaker review.
- PWA is live: `portal/public/sw.js` (cache version stamped by `tools/sw.mjs`),
  manifest and icons; headers include HSTS and the generated `_headers` are
  applied by the preview server as well as Cloudflare Pages.
- ADR-004 / ADR-012 (Walzer as the generator, vendored) are PROPOSED.
- ADR-009 (persistent audio across navigations) is unproven on iOS; treat it as
  an attempt, not a guarantee.

### Commit trailer

```
Actor: t1m
```
