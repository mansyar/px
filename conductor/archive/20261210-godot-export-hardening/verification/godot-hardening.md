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
pnpm exec tsx src/cli.ts render --file .conductor/evidence/godot-hardening/humanoid-src/humanoid.px.json --out .conductor/evidence/godot-hardening/exports/humanoid.png --export
pnpm exec tsx src/cli.ts render --file .conductor/evidence/godot-hardening/empty.px.json --out .conductor/evidence/godot-hardening/exports/empty.png --export
```

The humanoid export above runs from the evidence copy (`humanoid-src/`: recipe + repo-root `px.style.json`). The direct command (`--file test/art/v2/humanoid/humanoid.px.json`) was attempted first and exits 1 `E_STYLE_MISSING` — see Finding F1 below.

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

- **Run 1 (superseded, validator-authoring defect):** exit 0 but incomplete — a `String(float)` call in the empty-trim `-0` check raised a runtime error that aborted the empty asset's remaining checks while the run still printed PASS. Fixed before recording any PASS: the check now uses integer comparison plus a raw-text `-0` scan, and every asset must reach a completion sentinel or the run FAILs. Both runs are recorded here per FR-6; no product code was touched. Raw run-1 output was not retained (overwritten by the fixed run's capture file), so the abort is documented narratively only.
- **Run 2 (final):** exit 0, `GODOT_VALIDATION=PASS checks=20`, stderr/stdout captured to `.conductor/evidence/godot-hardening/validate-4.7.2.stdout.txt`.

| Cell | Checks | Result |
|---|---|---|
| hero (16×16, trim 4,4,8,8) | meta_loaded, texture_loaded (16×16), texture_path, filter_centered, offset_origin `[-4,-4]`, anchor.pivot `[8,8]→[4,4]` inside 8×8 | PASS |
| humanoid (32×32, trim 8,1,22,30) | meta_loaded, texture_loaded (32×32), texture_path, filter_centered, offset_origin `[-8,-1]`, anchors foot_origin `[16,30]→[8,29]`, hand_weapon `[26,25]→[18,24]`, pivot `[16,16]→[8,15]` all inside 22×30 | PASS |
| empty (16×16, trim 0,0,0,0) | meta_loaded, texture_loaded (16×16), texture_path, filter_centered, offset_origin `[0,0]` with no `-0` in meta text, anchor_transform (none declared) | PASS |

Import step before validation: `godot --headless --import --path <project>` exited 0 and created only the project-local `.godot/` cache plus `*.png.import` sidecars and `validate.gd.uid`, all inside the evidence dir. Post-import hashes are recorded in the Phase 2 invariance table (measured identical for 4.7.2).

## Phase 2 — Second version + hash invariance

### Second-version provenance (FR-3)

| Item | Value |
|---|---|
| Version | Godot 4.5.2-stable (latest official 4.5.x at execution time; 4.5.2 > 4.5.1 > 4.5, per `godotengine/godot` releases) |
| Source URL | `https://github.com/godotengine/godot/releases/download/4.5.2-stable/Godot_v4.5.2-stable_win64.exe.zip` (official godotengine.org download mirror; the TuxFamily directory listing returned no index for this path, so the GitHub release asset was used) |
| Zip size | 77,480,943 bytes |
| Zip sha256 | `3766090865330AB2A0ED33594520394B711C620B1378F9223904FAEEF60F2F14` — matches the GitHub API asset `digest` for this file exactly |
| Exe sha256 | `A2A2EB7EAE9CE159042F6DC3ACA89F6D0E4CCCB92D3A4892CC8128C958B1D466` (`Godot_v4.5.2-stable_win64.exe`) |
| Version string | `4.5.2.stable.official.6ce3de25a` (`--version`, exit 0) |
| Location | `.conductor/evidence/godot-hardening/godot-4.5.2/` (gitignored) |

### Second-version cells (FR-3)

Fresh scratch project `project-4.5.2/` (asset copies, no prior `.godot/` cache), imported with the 4.5.2 binary, then the identical validator:

```text
Godot_v4.5.2-stable_win64.exe --headless --import --path .conductor/evidence/godot-hardening/project-4.5.2   (exit 0)
Godot_v4.5.2-stable_win64.exe --headless --path .conductor/evidence/godot-hardening/project-4.5.2 --script res://validate.gd   (exit 0)
```

Result: `GODOT_VALIDATION=PASS checks=20` — all three assets (hero, humanoid, empty) pass every check on 4.5.2, identical assertion details to the 4.7.2 run. Captured output: `.conductor/evidence/godot-hardening/validate-4.5.2.stdout.txt`.

### Hash invariance (FR-4)

PNG and meta sha256 measured pre-import (exports dir), post-import on 4.7.2 (`project/`), and post-import on 4.5.2 (`project-4.5.2/`). Every cell is byte-identical at all three points:

| File | sha256 (all three measurements) | 4.7.2 | 4.5.2 |
|---|---|---|---|
| hero.png | `8D9074157A61E030355DAA15489ED85FD37A73074087EE77CC45AEEF28F027CB` | equal | equal |
| hero.meta.json | `5420FD7AA2B508781BE8D188CED41D5DD5AA90ADB4A5788F8A36E0FF7894C068` | equal | equal |
| humanoid.png | `76C4BA9BEECDBFDD56FD27AD69EA21B2F575092D59A74BE9F4EEF73409FB9EE1` | equal | equal |
| humanoid.meta.json | `3DCA9B5F66F2B696F7C10DFFD6F929D0E63487135C0FD6BE7DFDD638544825D8` | equal | equal |
| empty.png | `A901AFAE7BDB66678F08A39B32F8A46DA9864C8A64FABC0E77A7F12B93DF12BA` | equal | equal |
| empty.meta.json | `2C6B9EF4ED9C40C421F5D8777B2E2F0396D767B9CDBD6430F19DD449B07B62C0` | equal | equal |
| `test/art/scores.json` | `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D` | pre/post track equal | pre/post track equal |

Raw hash lists: `hashes-pre-import.txt`, `hashes-post-import-4.7.2.txt`, `hashes-post-import-4.5.2.txt` in the evidence dir. Import caches (`.godot/`, `*.png.import` sidecars, `validate.gd.uid`) exist only inside the gitignored evidence projects. Raw exe/zip hash list: `hashes-exe.txt` in the evidence dir.

## Phase 3 — Record, checklist, audit

### Manual GUI-import checklist (FR-5) — status: pending-user

Not executed in this track and **never recorded as PASS** here. A human with the Godot editor should complete, per asset (`hero`, `humanoid`, `empty`) and per version (4.7.2, 4.5.2):

1. Open/create a scratch project in the editor; copy the asset's `.png` + `.meta.json` pair into it; wait for import and confirm no import errors appear.
2. Select the PNG in the FileSystem panel; open the Import tab and confirm Filter is not Linear (nearest/disabled) and note the observed compress/mipmap defaults.
3. Add a `Sprite2D`, assign the texture, confirm `centered = false`, then set the Inspector Offset from the meta (`hero [-4,-4]`, `humanoid [-8,-1]`, `empty [0,0]`) and confirm the sprite's painted pixels land at the trim-box origin (`hero (4,4)`, `humanoid (8,1)`, `empty` fully transparent).
4. Spot-check anchors against the meta (`hero pivot [8,8]`; `humanoid foot_origin [16,30]`, `hand_weapon [26,25]`, `pivot [16,16]`; `empty` declares none).
5. Record date, editor version, and per-step result back into this file, changing the status above from pending-user only with that evidence attached.

### Findings (FR-6 — recorded, not fixed in-track)

- **F1 (product usability):** exporting `test/art/v2/humanoid/humanoid.px.json` directly from the repo root exits 1 with `E_STYLE_MISSING` — its `design.style` is `@project`, the recipe carries no embedded `style_snapshot`, and there is no `px.style.json` beside the recipe in `test/art/v2/humanoid/` (the repo-root style is not picked up for this path). Workaround used here: copy recipe + root `px.style.json` into one directory and export from there (the November validation method). Follow-up candidate: re-init/embed a snapshot for this asset, or document the copy requirement where the asset is documented.
- **F2 (validator authoring, fixed):** validator run 1 aborted the empty-asset checks via an invalid `String(float)` constructor while still reporting PASS. Fixed with integer comparison, a raw-text `-0` scan, and per-asset completion sentinels; both runs recorded in Phase 1. No product code changed.
- **F3 (environment):** the TuxFamily download index returned an empty listing and a 404 for the 4.5.2 path; the official `godotengine/godot` GitHub release asset was used instead and verified byte-for-byte against the published API digest. No validity impact.
- **F4 (observation):** the humanoid canonical export carries many info-level `BANDING`/`CLUSTER_THIN` lint findings; the non-strict export still exits 0 and the PNG/meta bytes are unaffected. Recorded only.

### Carried limitations

- GUI/editor import path unexercised (checklist above, pending-user).
- Versions exercised: 4.7.2 and 4.5.2 only (not every 4.4.x/4.5.x patch).
- The headless validator loads textures via `Image.load_from_file`; it does not exercise editor-created texture resources beyond the `--import` cache step.
- The humanoid recipe has no embedded style snapshot (see F1).

### Validator source (final, as run on both versions)

```gdscript
extends SceneTree

# px Godot metadata validator (headless).
# Runs the same assertions against every exported asset in this project:
# texture loads at full canvas size, texture_path/filter/centered match the
# meta contract, godot.offset equals generic.origin equals [-trim.x, -trim.y],
# and every anchor maps into the trim box under that offset.
# Optional user args after `--` filter the asset list (e.g. `-- hero`).
# Prints one `ASSERT name=<id> result=PASS|FAIL detail=...` line per check,
# then `GODOT_VALIDATION=PASS|FAIL`; exit 0 only when every check passes.

var failures: Array = []
var checks: int = 0
var completed: Array = []


func _init() -> void:
	var assets: Array = ["hero", "humanoid", "empty"]
	var args: Dictionary = {}
	for a in OS.get_cmdline_user_args():
		args[a] = true
	if not args.is_empty():
		var filtered: Array = []
		for a in assets:
			if args.has(a):
				filtered.append(a)
		assets = filtered
	print("ENGINE version=", Engine.get_version_info().get("string", "?"))
	for asset in assets:
		validate_asset(asset)
		if not completed.has(asset):
			failures.append(asset + ".incomplete")
			push_error(asset + " validation aborted before completion")
	if failures.is_empty():
		print("GODOT_VALIDATION=PASS checks=", checks)
		quit(0)
	else:
		print("GODOT_VALIDATION=FAIL checks=", checks, " failures=", failures.size())
		quit(1)


func check(id: String, ok: bool, detail: String) -> void:
	checks += 1
	var result: String = "PASS" if ok else "FAIL"
	print("ASSERT name=", id, " result=", result, " detail=", detail)
	if not ok:
		failures.append(id)
		push_error(id + " FAILED: " + detail)


func validate_asset(asset: String) -> void:
	var meta_path: String = "res://" + asset + ".meta.json"
	var png_path: String = "res://" + asset + ".png"
	var raw: String = ""
	var f: FileAccess = FileAccess.open(meta_path, FileAccess.READ)
	if f != null:
		raw = f.get_as_text()
		f.close()
	var doc: Variant = JSON.parse_string(raw) if raw != "" else null
	check(asset + ".meta_loaded", typeof(doc) == TYPE_DICTIONARY,
		"meta readable at " + meta_path)
	if typeof(doc) != TYPE_DICTIONARY:
		completed.append(asset)
		return
	var godot: Dictionary = doc["godot"]
	var generic: Dictionary = doc["generic"]
	var canvas: Dictionary = generic["canvas"]
	var trim: Dictionary = generic["trim"]
	var origin: Dictionary = generic["origin"]
	var offset: Array = godot["offset"]
	var img: Image = Image.load_from_file(ProjectSettings.globalize_path(png_path))
	var tex_ok: bool = img != null and img.get_width() == int(canvas["width"]) \
		and img.get_height() == int(canvas["height"])
	var tex_detail: String = "image null"
	if img != null:
		tex_detail = "size=" + str(img.get_width()) + "x" + str(img.get_height()) \
			+ " canvas=" + str(canvas["width"]) + "x" + str(canvas["height"]) \
			+ " trim=" + str(trim)
	check(asset + ".texture_loaded", tex_ok, tex_detail)
	check(asset + ".texture_path", String(godot["texture_path"]) == asset + ".png",
		"texture_path=" + str(godot["texture_path"]))
	check(asset + ".filter_centered",
		godot["filter"] == false and godot["centered"] == false,
		"filter=" + str(godot["filter"]) + " centered=" + str(godot["centered"]))
	var want_ox: int = -int(trim["x"])
	var want_oy: int = -int(trim["y"])
	var offset_ok: bool = int(offset[0]) == want_ox and int(offset[1]) == want_oy \
		and int(origin["x"]) == want_ox and int(origin["y"]) == want_oy
	if int(trim["x"]) == 0 and int(trim["y"]) == 0:
		offset_ok = offset_ok and int(offset[0]) == 0 and int(offset[1]) == 0 \
			and raw.find("-0") == -1
	check(asset + ".offset_origin", offset_ok,
		"offset=" + str(offset) + " origin=" + str(origin) \
		+ " want=[" + str(want_ox) + "," + str(want_oy) + "]")
	var anchors: Dictionary = godot["anchors"]
	if anchors.is_empty():
		check(asset + ".anchor_transform", true, "no anchors declared")
		completed.append(asset)
		return
	for key in anchors.keys():
		var a: Array = anchors[key]
		var lx: int = int(a[0]) + int(offset[0])
		var ly: int = int(a[1]) + int(offset[1])
		var algebra_ok: bool = lx == int(a[0]) - int(trim["x"]) \
			and ly == int(a[1]) - int(trim["y"])
		var inside: bool = true
		var box_note: String = ""
		if int(trim["w"]) > 0 and int(trim["h"]) > 0:
			inside = lx >= 0 and lx < int(trim["w"]) and ly >= 0 and ly < int(trim["h"])
			box_note = " trim_box=" + str(int(trim["w"])) + "x" + str(int(trim["h"]))
		else:
			box_note = " empty-trim: inside-check skipped, local must equal anchor"
			inside = lx == int(a[0]) and ly == int(a[1])
		check(asset + ".anchor." + key, algebra_ok and inside,
			"anchor=" + str(a) + " local=[" + str(lx) + "," + str(ly) + "]" + box_note)
	completed.append(asset)
```

### Diff audit + full gate (AC-8, NFR-1, NFR-3)

- `git diff --stat 6ef5d1b066ae3a79ef95d11beea805bf5653d92e` is confined to Conductor state: `conductor/roadmap.md` (RM-6 link from track setup), `conductor/tracks.md`, this track's files (`index.md`, `metadata.json`, `plan.md`, `spec.md`, `verification/godot-hardening.md`), plus the dated tech-stack note added with this phase. No `src/`, golden, recipe, or scores change.
- No `.import` files or export artifacts in the working tree outside the gitignored `.conductor/evidence/godot-hardening/` (verified by recursive search + `git status`).
- `pnpm verify` green at Phase 3 close (see the integrated verification record for the final gate output).
