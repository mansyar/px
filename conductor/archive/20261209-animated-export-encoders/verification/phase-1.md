# Phase 1 Verification — GIF/APNG Encoder Cores

- Track: `20261209-animated-export-encoders`
- Phase: 1 (Encoder cores: deterministic `src/render/gif.ts` and `src/render/apng.ts`)
- Date: 2026-12-10
- Branch: `feat/20261209-animated-export-encoders`
- Base: `6ca9b286b5b16c661d9cf79ef1733607bd06607d`
- Head: `a48cae53daf592015e7f98eef937fbd48844f2e4` (task commits: `2aebdcb4e2ff98efc4502e723b2104a81d8d811d` GIF core, `5274074261907b476433db00cc18f297ac4bc908` APNG core, `a48cae53daf592015e7f98eef937fbd48844f2e4` tests; this evidence file is committed after that head)
- Result: pass

## Primary verification

| Command | Exit code | Result |
| --- | --- | --- |
| `pnpm vitest run test/render/gif.test.ts test/render/apng.test.ts` | 0 | 2 test files passed, 28 tests passed |
| Primary (orchestrator) independent rerun of the same command | 0 | 28 passed; spot-checked `gif.ts` LZW decoder-width simulation and `apng.ts` fcTL sequence/delay layout; task commits squashed into one phase commit `5902bbf` |

## Acceptance criteria

| Criterion | Evidence | Result |
| --- | --- | --- |
| AC-1 GIF valid, decodable, loop extension, inter-frame delays with 1cs minimum incl. sub-10ms clamp, transparency | `test/render/gif.test.ts` independent byte-walking parser + independent LZW decoder; delays `[undefined,250,1,15,5]` ms → `[10,25,1,2,1]` cs; GCE transparent flag/index 0/disposal 0 | pass |
| AC-2 APNG chunk declaration/order, `acTL` `num_plays` 0 looping | `test/render/apng.test.ts` independent chunk walker with CRC checks; order IHDR, acTL, fcTL/IDAT, fcTL/fdAT…, IEND | pass |
| AC-5 shared declared-or-100ms duration semantics in both builders | `frameDurationMs` shared from `gif.ts`; GIF centisecond rounding vs APNG exact `delay_num`/1000 | pass |
| AC-6 determinism / golden rerun | Byte-identical reruns in both suites; pinned SHA-256 goldens below | pass |
| AC-9 GIF padding of undersized frames to canvas | Top-left anchored padding with reserved index; width/height maxima taken independently | pass |
| FR-9 pixel fidelity | GIF: LZW-decoded 128×128 seeded pseudo-random frame and 64×64 solid frame round-trip exactly; opaque black kept distinct from transparency. APNG: frame 0 round-trips through `decodePng` | pass |
| FR-4 / FR-5 cores | `encodeGif` (GIF89a, NETSCAPE2.0 loop 0, GCT padded to power of two, 256-entry cap incl. reserved → `E_BAD_PARAM`); `encodeApng` (uniform-dimension assertion, `fcTL`/`fdAT` sequences from 0) | pass |

## Golden results

| Builder | Fixture | SHA-256 |
| --- | --- | --- |
| GIF | Fixed two-frame 2×2 RGB fixture in `test/render/gif.test.ts` | `a90b47e771103e295d0c0920ade52d1646f1e7805e2c02e399f2b86d8e780971` |
| APNG | Fixed two-frame 2×1 fixture in `test/render/apng.test.ts` | `3c537af23c8da2423ee0db5cae0ad88a79ab7edd387d19eeb62abe1034815885` |

## Evidence paths

- `src/render/gif.ts`
- `src/render/apng.ts`
- `test/render/gif.test.ts`
- `test/render/apng.test.ts`
- `conductor/tracks/20261209-animated-export-encoders/verification/phase-1.md` (this file)

## Deviations

None. All changed paths are within the brief's `Touches` list plus this evidence file.

## Notes

- Palette construction: reserved index 0, then opaque `SlotTable.rgba` colours in SlotTable order, deduplicated by exact RGB; fully transparent slots and `TRANSPARENT_SLOT` map to the reserved index. An opaque black slot keeps its own (duplicate-RGB) entry so it never decodes as transparent. Distinct entries including reserved are capped at 256, otherwise `E_BAD_PARAM`.
- The GIF LZW encoder tracks emitted code widths by simulating the decoder state, which keeps the final prefix and EOI codes aligned after width growth and dictionary resets at 4096 entries; the 128×128 pseudo-random test exercises both.
- APNG `fcTL` `delay_num`/`delay_den` are uint16 fields, so durations are written exact in milliseconds over 1000 with `delay_num` capped at 65535 (`E_BAD_PARAM` beyond); GIF delays above 65535cs likewise raise `E_BAD_PARAM` instead of wrapping.
- First verification run failed on an APNG uint16 delay-field bug and two test-parser/expectation bugs; fixed in one round, then the APNG golden hash was pinned from the corrected output and the suite passed (final run: 28 passed).
