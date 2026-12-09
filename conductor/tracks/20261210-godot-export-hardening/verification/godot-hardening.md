# Godot Export Hardening — Verification Record

**Track:** `20261210-godot-export-hardening` · **Date:** 2026-12-10
**Scope:** validation-only. No product code changed; findings are recorded, not fixed (FR-6).
**Scratch area:** `.conductor/evidence/godot-hardening/` (gitignored). This file is the committed evidence.

## Environment

| Item | Value |
|---|---|
| Primary binary | `C:\Godot\godot.exe` |
| Primary version string | `4.7.2.stable.mono.official.ed1daf0bf` (`--version`, exit 0) |
| Primary exe sha256 | `45336315EB6F1A52A8923BC4F2CE8079A03DC4939DCB7D531047890F1F7CDFAB` |
| Scores hash (pre-track) | `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D` (`test/art/scores.json`) |

Second-version provenance is recorded in Phase 2 below.

## Phase 1 — Exports + 4.7.2 headless cells

### Exports (FR-1)

Canonical non-strict `--export` commands (cwd = repo root):

```text
pnpm exec tsx src/cli.ts render --file test/goldens/fixtures/hero.px.json --out .conductor/evidence/godot-hardening/exports/hero.png --export
pnpm exec tsx src/cli.ts render --file test/art/v2/humanoid/humanoid.px.json --out .conductor/evidence/godot-hardening/exports/humanoid.png --export
pnpm exec tsx src/cli.ts render --file .conductor/evidence/godot-hardening/empty.px.json --out .conductor/evidence/godot-hardening/exports/empty.png --export
```

| Asset | Exit | Notes |
|---|---|---|
| hero | 0 | PNG/meta byte-identical to the November golden hashes (see hash table) |
| humanoid (direct) | 1 | `E_STYLE_MISSING`: style `@project` not resolved from `test/art/v2/humanoid/` (no adjacent `px.style.json`); see Finding F1 |
| humanoid (evidence copy) | 0 | Recipe copied to `.conductor/evidence/godot-hardening/humanoid-src/` with the repo-root `px.style.json` alongside, then exported — the same copy-the-style method used by the November validation |
| empty | 0 | New in-track fixture (below) |

Empty-trim fixture (`.conductor/evidence/godot-hardening/empty.px.json`): version 1, 16×16 binary canvas, one palette color, one layer with zero ops, no anchors. Its meta reports `trim {0,0,0,0}`, `origin {0,0}`, `godot.offset [0,0]` (no `-0`), `anchors {}`.

### Pre-import hashes (sha256)

| File | Hash |
|---|---|
| `exports/hero.png` | `8D9074157A61E030355DAA15489ED85FD37A73074087EE77CC45AEEF28F027CB` |
| `exports/hero.meta.json` | `5420FD7AA2B508781BE8D188CED41D5DD5AA90ADB4A5788F8A36E0FF7894C068` |
| `exports/humanoid.png` | `76C4BA9BEECDBFDD56FD27AD69EA21B2F575092D59A74BE9F4EEF73409FB9EE1` |
| `exports/humanoid.meta.json` | `3DCA9B5F66F2B696F7C10DFFD6F929D0E63487135C0FD6BE7DFDD638544825D8` |
| `exports/empty.png` | `A901AFAE7BDB66678F08A39B32F8A46DA9864C8A64FABC0E77A7F12B93DF12BA` |
| `exports/empty.meta.json` | `2C6B9EF4ED9C40C421F5D8777B2E2F0396D767B9CDBD6430F19DD449B07B62C0` |
| `test/art/scores.json` | `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D` |

### Validator runs on 4.7.2 (FR-2)

Scratch project: `.conductor/evidence/godot-hardening/project/` (`project.godot` + `validate.gd` + asset copies). The validator is binary-path-parameterized: the same script runs under any `godot` binary via `--path`, and accepts an optional asset filter after `--`. Final source is transcribed in Phase 3.

Run command:

```text
C:\Godot\godot.exe --headless --path .conductor/evidence/godot-hardening/project --script res://validate.gd
```

- **Run 1 (superseded, validator-authoring defect):** exit 0 but incomplete — a `String(float)` call in the empty-trim `-0` check raised a runtime error that aborted the empty asset's remaining checks while the run still printed PASS. Fixed before recording any PASS: the check now uses integer comparison plus a raw-text `-0` scan, and every asset must reach a completion sentinel or the run FAILs. Both runs are recorded here per FR-6; no product code was touched.
- **Run 2 (final):** exit 0, `GODOT_VALIDATION=PASS checks=20`, stderr/stdout captured to `.conductor/evidence/godot-hardening/validate-4.7.2.stdout.txt`.

| Cell | Checks | Result |
|---|---|---|
| hero (16×16, trim 4,4,8,8) | meta_loaded, texture_loaded (16×16), texture_path, filter_centered, offset_origin `[-4,-4]`, anchor.pivot `[8,8]→[4,4]` inside 8×8 | PASS |
| humanoid (32×32, trim 8,1,22,30) | meta_loaded, texture_loaded (32×32), texture_path, filter_centered, offset_origin `[-8,-1]`, anchors foot_origin `[16,30]→[8,29]`, hand_weapon `[26,25]→[18,24]`, pivot `[16,16]→[8,15]` all inside 22×30 | PASS |
| empty (16×16, trim 0,0,0,0) | meta_loaded, texture_loaded (16×16), texture_path, filter_centered, offset_origin `[0,0]` with no `-0` in meta text, anchor_transform (none declared) | PASS |

Import step before validation: `godot --headless --import --path <project>` exited 0 and created only the project-local `.godot/` cache inside the evidence dir. Post-import hashes are recorded in the Phase 2 invariance table (measured identical for 4.7.2).

## Phase 2 — Second version + hash invariance

(pending)

## Phase 3 — Record, checklist, audit

(pending)
