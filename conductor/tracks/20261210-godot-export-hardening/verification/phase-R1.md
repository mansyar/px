# Phase R1 — Review Fixes (trivial-fix fast path)

**Date:** 2026-12-10 · **Round:** 1 · **Verdict at review:** PASS WITH FINDINGS

All five Low findings were mechanical documentation/evidence corrections in two
Conductor files (no behavior, code, or evidence-value change), fixed directly by
the primary under the trivial-fix fast path:

| Review finding | Fix |
|---|---|
| RF1 (commands block listed the failing direct humanoid export) | Block now shows the successful `humanoid-src` command; failed direct attempt annotated below the block |
| RF2 (exe sha256 values unbacked) | Raw `Get-FileHash` output for both exes + zip stored as `hashes-exe.txt` in the evidence dir (values match the record exactly); pointer added in the record |
| RF3 (`.godot/`-only cache inventory incomplete) | Reworded in both places to include `*.png.import` sidecars and `validate.gd.uid` (confinement claim unchanged) |
| RF4 (run-1 raw output not retained) | Record now states plainly that raw run-1 output was overwritten/not retained |
| RF5 (plan overstated transcription check as "byte-exactly") | Softened to "text-identically after CRLF normalization"; check output stored as `transcription-check.txt` (`match=true`) |

## Checks

- `pnpm verify` — exit 0 after the fixes (131 test files / 1234 tests; typecheck, lint, build green).
- Reviewer-requested `Get-FileHash` command run by primary: primary exe
  `45336315…CDFAB`, zip `37660908…2F14`, 4.5.2 exe `A2A2EB7E…1D466` — all match the record.
- `git diff` confined to `plan.md` + `verification/godot-hardening.md` (Conductor state only).
