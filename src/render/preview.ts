/**
 * Animated HTML preview builder (FR-3..FR-7).
 *
 * A pure builder: compiled frame PNGs plus optional declared durations in,
 * one deterministic self-contained HTML player out. Frames play in input
 * order; a declared `duration` is honoured exactly and a frame without one
 * (frame 0 always has none) holds for 100ms in the player only — the recipe
 * and its meta timeline are untouched. The document carries inline CSS and
 * script only: no external references, no timestamps, no paths, no random
 * ids, so identical inputs produce byte-identical output.
 */

import { Buffer } from 'node:buffer';
import { PxError } from '../core/errors.js';

/** Player-layer hold for a frame with no declared duration, in milliseconds. */
export const PREVIEW_DEFAULT_DURATION_MS = 100;

/** One compiled frame for the preview player. */
export interface PreviewFrame {
  /** PNG bytes as written by `encodePng`. */
  png: Uint8Array;
  /** Declared hold in milliseconds; absent frames use the 100ms default. */
  duration?: number;
}

function frameDataUri(png: Uint8Array): string {
  const bytes = Buffer.from(png.buffer, png.byteOffset, png.byteLength);
  return `data:image/png;base64,${bytes.toString('base64')}`;
}

function previewError(message: string, hint: string): PxError {
  return new PxError('E_BAD_PARAM', message, hint);
}

/**
 * Build the self-contained animated preview for `frames`, in order.
 *
 * Emitted timings are declared-or-100 (frame 0 included) as a machine-readable
 * `DURATIONS` array alongside the base64 `FRAMES`, so callers and tests can
 * read both back out of the document. An empty frame list, an empty PNG, or a
 * duration that is not a positive integer is rejected with `E_BAD_PARAM`.
 */
export function buildPreviewHtml(frames: readonly PreviewFrame[]): string {
  if (frames.length === 0) {
    throw previewError(
      'The animated preview needs at least one frame',
      'Render the recipe first, then pass its compiled frame PNGs to the preview builder.',
    );
  }
  const durations = frames.map((frame, index) => {
    if (frame.png.length === 0) {
      throw previewError(
        `Preview frame ${index} carries no PNG bytes`,
        'Pass the PNG bytes written by encodePng for every frame.',
      );
    }
    if (frame.duration === undefined) {
      return PREVIEW_DEFAULT_DURATION_MS;
    }
    if (!Number.isInteger(frame.duration) || frame.duration < 1) {
      throw previewError(
        `Preview frame ${index} declares a duration of ${frame.duration}ms`,
        'A declared duration is a positive integer number of milliseconds.',
      );
    }
    return frame.duration;
  });
  const uris = frames.map((frame) => frameDataUri(frame.png));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>px preview</title>
<style>
html, body { height: 100%; }
body {
  margin: 0;
  display: flex;
  flex-direction: column;
  font-family: sans-serif;
  background: #222222;
  color: #eeeeee;
}
#stage {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background-color: #ffffff;
  background-image: conic-gradient(#cccccc 25%, #ffffff 0 50%, #cccccc 0 75%, #ffffff 0);
  background-size: 16px 16px;
}
#frame {
  display: block;
  image-rendering: pixelated;
}
.controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px;
  background: #111111;
}
button {
  font: inherit;
  padding: 4px 12px;
}
#frameLabel {
  min-width: 5em;
  text-align: center;
}
</style>
</head>
<body>
<div id="stage"><img id="frame" alt="preview frame"></div>
<div class="controls">
<button id="prevBtn" type="button">Prev</button>
<button id="playBtn" type="button">Play</button>
<button id="nextBtn" type="button">Next</button>
<label><input id="loopToggle" type="checkbox" checked> Loop</label>
<span id="frameLabel"></span>
</div>
<script>
const FRAMES = ${JSON.stringify(uris)};
const DURATIONS = ${JSON.stringify(durations)};
const img = document.getElementById('frame');
const stage = document.getElementById('stage');
const playBtn = document.getElementById('playBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const loopToggle = document.getElementById('loopToggle');
const frameLabel = document.getElementById('frameLabel');
let index = 0;
let playing = false;
let timer = null;
function fitFrame() {
  if (!img.naturalWidth || !img.naturalHeight) {
    return;
  }
  const scale = Math.min(stage.clientWidth / img.naturalWidth, stage.clientHeight / img.naturalHeight);
  const factor = Math.max(1, Math.floor(scale));
  img.style.width = (img.naturalWidth * factor) + 'px';
  img.style.height = (img.naturalHeight * factor) + 'px';
}
function show() {
  img.src = FRAMES[index];
  frameLabel.textContent = (index + 1) + ' / ' + FRAMES.length;
  fitFrame();
}
function pausePlayback() {
  clearTimeout(timer);
  timer = null;
  playing = false;
  playBtn.textContent = 'Play';
}
function schedule() {
  clearTimeout(timer);
  if (!playing) {
    return;
  }
  timer = setTimeout(advance, DURATIONS[index]);
}
function advance() {
  if (index < FRAMES.length - 1) {
    index += 1;
    show();
    schedule();
  } else if (loopToggle.checked) {
    index = 0;
    show();
    schedule();
  } else {
    playing = false;
    playBtn.textContent = 'Play';
  }
}
function togglePlay() {
  playing = !playing;
  playBtn.textContent = playing ? 'Pause' : 'Play';
  if (playing) {
    // Restart from the first frame when Play is pressed on the last
    // frame with loop off, instead of dead-ending after one hold.
    if (index === FRAMES.length - 1 && !loopToggle.checked) {
      index = 0;
      show();
    }
    schedule();
  } else {
    clearTimeout(timer);
  }
}
function stepPrev() {
  pausePlayback();
  index = Math.max(0, index - 1);
  show();
}
function stepNext() {
  pausePlayback();
  index = Math.min(FRAMES.length - 1, index + 1);
  show();
}
playBtn.addEventListener('click', togglePlay);
prevBtn.addEventListener('click', stepPrev);
nextBtn.addEventListener('click', stepNext);
img.addEventListener('load', fitFrame);
window.addEventListener('resize', fitFrame);
show();
</script>
</body>
</html>
`;
}
