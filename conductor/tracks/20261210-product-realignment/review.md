# Review — Product Realignment

- **Track:** 20261210-product-realignment — Product Realignment
- **Branch:** chore/20261210-product-realignment
- **Base commit:** 17fbe62ab31b0d59bd1b4745830691f973bbb1d0 (origin/main)
- **Head commit:** 44596a09561625cc55a4b68048ad494a46698dfd
- **Review date:** 2026-12-10
- **Result:** approve-with-followups

## Checks performed

- Read `spec.md`, `plan.md`, `verification/phase-1.md`, `verification/phase-2.md`
  (including the FR-6 audit table), final `conductor/product.md`,
  `conductor/workflow.md` (Workflow Config / Review), `conductor/roadmap.md`
  (RM-9..RM-12), and `conductor/code_styleguides/general.md` /
  `typescript.md`.
- `git diff --stat` / `--name-only` from base to HEAD: 9 files, limited to
  `conductor/product.md` plus Conductor state (`roadmap.md`, `tracks.md`, track
  index/metadata/plan/spec, `verification/phase-1.md`, `phase-2.md`). No edits
  under `src/`, `test/`, or `scripts/`; none to `package.json`,
  `opencode.json`, tsconfigs, `product-guidelines.md`, or `tech-stack.md`.
- Reviewed the `conductor/product.md` diff against spec AC-1..AC-3,
  AC-6/NFR-1/NFR-2, and spot-checked the roadmap/tracks diff (RM-12 linked to
  this track; tracks.md in-progress row added).
- Greps over final `conductor/product.md`: stale-term sweep (Phase 1/static
  framing, single-frame, pixel artist, secondary/tertiary personas, non-goal,
  scope creep, deferred, member-of-public phrasing) — no matches; dated
  notes — no 2026-11-18/19 note, exactly one 2026-12-10 note at line 104;
  RM-9/RM-10/RM-11/`roadmap.md` references present with the roadmap linked.
- FR-5 spot-check: content of the removed 2026-11-18/19 notes is folded into
  the body (shipped animation/GIF-APNG/Godot scope, achieved gate/legibility
  metrics, binary-alpha resolved line) and the new note states the superseded
  notes remain in git history; nothing durable is lost.
- FR-6 spot-checks against archived sources, all matching the body claims:
  `20261119-animation-foundations` (v1.4 frames, frame 0 = layers, shared
  canvas/palette/design, single-row sheet, strict any-frame),
  `20261119-animation-playback` (`--onion` strip, timeline block),
  `20261120-frame-authoring` (`px frame` / `px_frame`),
  `20261209-animated-export-encoders` (deterministic GIF89a/APNG, durations,
  loop forever), `20261209-animated-html-preview` (`render --html` /
  MCP `html: true`), `20261209-lint-severity-tiers`
  (`OUT_OF_BOUNDS`/`ORPHAN_PIXEL` error-tier blocking),
  `20261209-recipe-portability` (`design.style_snapshot` embedding),
  `20261210-godot-export-hardening` (Godot 4.7.2/4.5.2 headless pass,
  offset/anchor contract, hash invariance), `20261118-gate-publishable-pass`
  (mean 3.82, zero below-floor, `gemini-3.5-flash-lite`, 7 assets / 14 passes),
  and `20261118-agent-legibility-verification` (9/11/12/11 calls, zero
  bounding-box/orphan findings, silhouettes 5/4/5/5, residual strict-gate
  craft gaps disclosed).
- Preservation: Vision (determinism, indexed-canvas principle) and the
  Integrations facts are untouched by the diff; Open Questions still states
  "none blocking".
- Independent `pnpm verify` on this branch: exit 0 — typecheck, script
  typecheck, lint (1 pre-existing warning in untouched
  `test/recipe/version-1-2.test.ts:50`), 131 test files / 1234 tests passed,
  build succeeded. `git status` clean before writing this review.

## Findings

| Severity | Location | Issue | Evidence | Suggestion |
|---|---|---|---|---|
| low | `conductor/tracks/20261210-product-realignment/verification/phase-2.md:32-35` | Acceptance-criteria table mislabels spec AC ids: its "AC-1" is a composite FR check, "AC-3" is spec AC-6 (dated notes), and "AC-6" is spec AC-5 (diff scope), while spec AC-1 (`pnpm verify`), AC-3 (future-scope/roadmap link), and AC-4 (audit table) have no row under their own ids. Traceability/confusion only — the underlying evidence exists elsewhere in the phase files. | Spec defines AC-1 = `pnpm verify`, AC-3 = future scope, AC-5 = diff scope, AC-6 = dated notes (`spec.md:67-72`); phase-2 labels them differently (phase-2.md:32-35). | Relabel the phase-2 table rows to the spec ids (add explicit rows for AC-1 verify, AC-3 future scope, AC-4 audit) or add a mapping note. |

## Acceptance-criteria coverage

| ID | Result | Evidence |
|---|---|---|
| AC-1 (`pnpm verify` exits 0) | pass | Independent `pnpm verify` run by reviewer: exit 0, 131 files / 1234 tests; also recorded in phase-1 and phase-2 verification. |
| AC-2 (no stale-claim remnants) | pass | Reviewer stale-term grep over `conductor/product.md`: no matches; Personas (lines 9–14) now AI-agent-primary + single operator; Risks table has no scope-creep row. |
| AC-3 (Future scope lists RM-9/10/11 with criteria, links roadmap) | pass | `conductor/product.md:52-64` — RM-9/RM-10/RM-11 rows with one-line decision criteria, unroadmapped RNG/npm/interpolation/video/engine rows, link to `roadmap.md`; matches `conductor/roadmap.md` Later bucket. |
| AC-4 (FR-6 audit table traces claims to sources) | pass | Phase-2 verification audit table; reviewer spot-checked animation, playback, frame authoring, encoders, HTML preview, lint tiers, portability, Godot hardening, gate, and legibility sources against body claims. |
| AC-5 (diff scope: product.md + Conductor state only) | pass | Base-to-HEAD name list: 9 files, all `conductor/` docs/state; no `src/`, `test/`, `scripts/`, config, guidelines, or tech-stack edits. |
| AC-6 (superseded notes absent; one 2026-12-10 note) | pass | Grep: no 2026-11-18/19 dated note; exactly one 2026-12-10 note at `conductor/product.md:104` recording the realignment as docs-only. |
| NFR-1 (docs-only diff) | pass | Same diff-scope evidence as AC-5. |
| NFR-2 (zero internal contradiction) | pass | Shipped scope states delivered animation/export/Godot (lines 40–50); future scope (lines 52–64) lists only unshipped items as future; resolved binary-alpha line (99) agrees with RM-10 future row. |

## Style-guide notes

- `general.md`: the standing rule that documentation be kept up to date
  applies and is satisfied — the product definition now describes shipped
  reality. No other general-guide rules are engaged by a docs-only diff.
- `typescript.md`: not applicable to this track (no code changed); lint was
  still exercised via `pnpm verify` and produced only the one pre-existing
  warning in an untouched test file, which is out of scope for this diff.

## Follow-ups (GitHub-issue candidates)

1. **Low — fix phase-2 AC labeling:** relabel the acceptance table in
   `verification/phase-2.md` to the spec's AC ids (see Findings). Docs-only,
   no behavior impact.
2. **Bookkeeping — RM-12 roadmap row:** `conductor/roadmap.md` RM-12 remains
   present pending normal track-completion sync removing it once this track
   closes; no action needed beyond the standard completion step.
