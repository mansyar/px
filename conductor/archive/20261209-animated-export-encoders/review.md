# Review — GIF/APNG Animated Export

- Track: `20261209-animated-export-encoders`
- Reviewed range: `7bd4782848017857da705590ffe1463f065fd9de` .. `bb055bae4c0c6141482e58e7db92566d74059b98` (pre-fix head)
- Reviewer: `conductor-reviewer` subagent (strict mode)
- Verdict: **PASS WITH FINDINGS** (approve-with-notes; no Critical/High findings)
- Rounds: 1

## Findings and resolutions

All findings were resolvable in-scope and were fixed by the orchestrator after
review (`245d276`, `6812c2b`); post-fix `pnpm verify` is green (1234 tests).

| ID | Sev | Finding | Resolution |
| --- | --- | --- | --- |
| F1 | Medium | GIF GCE disposal 0: decoders defaulting to leave-in-place show prior frame through transparent/padded pixels (ghosting; FR-6/FR-9/AC-9) | Emit disposal 2 (restore to background = transparent index 0, packed byte 0x09); compositing simulation test added; GIF golden re-pinned (`eb19cb87…4c344c3`) |
| F2 | Medium | AC-9 APNG half unevidenced: write-layer padding unexported/untested, APNG transparency never fixture-tested | Padding extracted to exported `padFrameIndices` with a unit test; APNG transparency-retention test through `fdAT` reconstruction added |
| F3 | Medium | Delay-cap contract incomplete: no boundary tests, caps undocumented, generic error hints (FR-4) | Specific `E_BAD_PARAM` messages naming each cap (GIF 65535cs/655350ms, APNG 65535ms); boundary tests at both caps; caps documented in `docs/animation.md` and MCP `gif`/`apng` descriptions |
| F4 | Low | Integration fixture never parsed frame counts/delays from CLI-produced files (AC-1/AC-2) | GIF GCE/csentisecond and APNG fcTL scanners added; framed fixture asserts delays `[10, 25, 10]`cs and `[[100,1000],[250,1000],[100,1000]]` |

Reviewer judgments accepted: the 65535 delay caps are format-inherent
(GIF uint16cs; FR-4's mandated APNG ms/1000 fraction) and fail-closed
`E_BAD_PARAM` is the correct resolution; the Phase 1 biome format commit
(`2e72609`) is formatting-only with no behavior change.

## Coverage

FR-1, FR-2, FR-3, FR-5, FR-7, FR-8, FR-10, AC-3–AC-8, NFR-1, NFR-2: covered.
FR-4, FR-6, FR-9, AC-1, AC-2, AC-9: partial at review time; gaps closed by the
F1–F4 fixes above. NFR-3 (encoder performance): code-inspection only, no
benchmark test — accepted, unchanged.
