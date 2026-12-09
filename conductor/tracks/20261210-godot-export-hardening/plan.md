# Godot Export Hardening — Implementation Plan

**Track:** `20261210-godot-export-hardening` · **Base:** `main` @ `6ef5d1b066ae3a79ef95d11beea805bf5653d92e`

## Phase 1: Exports + 4.7.2 headless cells

- **Goal:** Canonical exports exist for golden, empty-trim, and humanoid assets, and all three PASS the headless validator on Godot 4.7.2.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-7 (record start)
- **Touches:** `.conductor/evidence/godot-hardening/**`, `conductor/tracks/20261210-godot-export-hardening/verification/godot-hardening.md`
- **Verification:** `godot --headless --path .conductor/evidence/godot-hardening/project --script res://validate.gd` exits 0 with `GODOT_VALIDATION=PASS` captured to a file in the evidence dir
- **Status:** verified
- **Result:** All three assets PASS 20/20 headless checks on Godot 4.7.2 (`GODOT_VALIDATION=PASS`, exit 0); hero PNG/meta byte-identical to November golden hashes; validator run-1 authoring defect fixed transparently with both runs recorded.
- **Checkpoint:** phase-1 @ `754d68047fb12b889a5979447f528e5cdb50f15f` (2026-12-10)
- **Evidence:** `verification/godot-hardening.md` §Phase 1; scratch outputs under `.conductor/evidence/godot-hardening/`

- [x] **P1.T1: Canonical exports + pre-import hash table** — covers: FR-1
  - [x] **P1.T1.1:** Export `test/goldens/fixtures/hero.px.json` and `test/art/v2/humanoid/humanoid.px.json` with `--export` (non-strict) into the evidence dir; record PNG + meta sha256 per asset
  - [x] **P1.T1.2:** Author the empty-trim fixture (fully transparent canvas recipe) under the evidence dir and export it the same way (`--export`, non-strict); record its hashes and confirm trim `{0,0,0,0}` in its meta
- [x] **P1.T2: Scratch project + validator on 4.7.2** — covers: FR-2
  - [x] **P1.T2.1:** Create the scratch Godot project under `.conductor/evidence/godot-hardening/project/` with a binary-path-parameterized `validate.gd` asserting: full-canvas texture load, `texture_path`, `filter=false`, `centered=false`, `offset == origin == [-trim.x,-trim.y]`, anchor mapping inside trim where present, empty-trim offset `[0,0]` (no `-0`)
  - [x] **P1.T2.2:** Run all three asset cells headlessly on Godot 4.7.2 (`C:\Godot\godot.exe`); fix validator-authoring defects transparently (both runs recorded); start the committed verification record with the E-table

## Phase 2: Second version + hash invariance

- **Goal:** The same validator PASSes (or limitations are recorded) on a downloaded 4.4.x/4.5.x, and post-import hash invariance is proven for every cell.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, AC-4, AC-5
- **Touches:** `.conductor/evidence/godot-hardening/**`, `conductor/tracks/20261210-godot-export-hardening/verification/godot-hardening.md`
- **Verification:** second-version headless run exits 0 with `GODOT_VALIDATION=PASS` (or the limitation + failure evidence is recorded); hash table complete in the record
- **Status:** verified
- **Result:** Godot 4.5.2-stable downloaded from the official godotengine GitHub release (zip sha256 matches the API digest); all three assets PASS 20/20 on a fresh scratch import; PNG/meta hashes byte-identical pre/post import on both versions; `scores.json` hash unchanged across the track.
- **Checkpoint:** phase-2 @ `86d568d9ad766822eabda372326eba793743ddba` (2026-12-10)
- **Evidence:** `verification/godot-hardening.md` §Phase 2; scratch outputs under `.conductor/evidence/godot-hardening/`

- [x] **P2.T1: Download second Godot version** — covers: FR-3
  - [x] **P2.T1.1:** Download the latest official Godot 4.4.x/4.5.x stable zip from godotengine.org into `.conductor/evidence/godot-hardening/`; record version string, URL, and zip + exe sha256; on failure record the limitation and stop this phase's cells
- [x] **P2.T2: Second-version matrix + invariance** — covers: FR-3, FR-4
  - [x] **P2.T2.1:** Run the validator against all three assets on the downloaded binary (fresh scratch import)
  - [x] **P2.T2.2:** Complete the hash-invariance table: PNG + meta sha256 pre/post import for every cell (both versions), plus `test/art/scores.json` hash pre/post track equality

## Phase 3: Record, checklist, audit

- **Goal:** The committed record is complete and honest, the GUI checklist is delivered pending-user, the dated note lands, and the diff is audited clean.
- **Depends on:** Phase 2
- **Covers:** FR-5, FR-6, FR-7, NFR-1, NFR-2, NFR-3, AC-6, AC-7, AC-8
- **Touches:** `conductor/tracks/20261210-godot-export-hardening/verification/godot-hardening.md`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** GUI checklist delivered pending-user (never PASS) with findings F1–F4 recorded and not fixed; final `validate.gd` transcribed text-identically after CRLF normalization (programmatically verified); dated 2026-12-10 tech-stack note added; diff vs base confined to Conductor state, no `.import`/artifacts in tree; `pnpm verify` exit 0.
- **Checkpoint:** phase-3 @ `bf1a69ceb3ff044a05ea91d52e4a0352c3efc3c6` (2026-12-10)
- **Evidence:** `verification/godot-hardening.md` §Phase 3

- [x] **P3.T1: GUI checklist + findings** — covers: FR-5, FR-6
  - [x] **P3.T1.1:** Write the manual GUI-import checklist section (pending-user, never PASS) and the findings/follow-up list (product defects recorded, not fixed) into the verification record
- [x] **P3.T2: Dated note + validator transcription** — covers: FR-7
  - [x] **P3.T2.1:** Transcribe the final `validate.gd` source into the verification record; add the dated (2026-12-10) tech-stack note summarizing the matrix and carried limitations
- [x] **P3.T3: Diff audit + full gate** — covers: NFR-1, NFR-3
  - [x] **P3.T3.1:** `git diff --stat 6ef5d1b066ae3a79ef95d11beea805bf5653d92e` confined to allowed files (track files + dated note; evidence dir gitignored); confirm no `.import` cache or export artifacts in the tree
  - [x] **P3.T3.2:** Run `pnpm verify` green
