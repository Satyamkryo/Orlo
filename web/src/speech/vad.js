// Voice-activity detection with an AnalyserNode RMS threshold (spec 2.9 B).
// Calls onQuiet after `quietMs` of continuous silence once speech started,
// onNoSpeech when nothing was heard within `noSpeechMs`, onMax at `maxMs`.
// Call stop() to release the AudioContext and the timer.
//
// The threshold adapts to the room: the first half second sets the noise
// floor, and speech is anything clearly above it (between 0.008 and 0.02).
// A fixed 0.02 missed soft or distant voices, so a second answer spoken more
// quietly than the first was thrown away as "silence".

export const MAX_THRESHOLD = 0.02;
export const MIN_THRESHOLD = 0.008;
const FRAME_MS = 100;
const PAUSE_MS = 1200;
const CALIBRATE_FRAMES = 5;

// How long to wait after they stop talking. Waiting to START is never cut
// (noSpeechMs stays long for people who take time to answer); once they have
// said something, a short answer ("haan", "na") ends after a short pause and a
// longer one gets a little more room for a pause mid-sentence.
export const SHORT_ANSWER_MS = 1500;
export const SHORT_PAUSE_MS = 800;
export const LONG_PAUSE_MS = 1500;

// Pure: the pause that ends a turn, for how long they have been speaking.
export function endPauseFor(speechMs) {
  return speechMs <= SHORT_ANSWER_MS ? SHORT_PAUSE_MS : LONG_PAUSE_MS;
}

// Pure: the speech threshold for a measured noise floor.
export function thresholdFor(noiseFloor) {
  if (!Number.isFinite(noiseFloor) || noiseFloor <= 0) return MIN_THRESHOLD;
  return Math.min(MAX_THRESHOLD, Math.max(MIN_THRESHOLD, noiseFloor * 3));
}

// Pure: should a turn that VAD called silent still go to speech-to-text?
// Yes when the loudest moment was clearly above the room's noise.
export function worthSending({ peak, noiseFloor }) {
  if (!Number.isFinite(peak)) return false;
  return peak >= Math.max(MIN_THRESHOLD * 0.75, (noiseFloor || 0) * 2.5);
}

export function monitorVad(
  stream,
  { onQuiet, onNoSpeech, onMax, quietMs = 3000, noSpeechMs = 8000, maxMs = 60000 } = {}
) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) {
    throw new Error("vad-unsupported");
  }
  const ctx = new Ctx();
  // A context made outside a tap can start suspended; then every frame reads
  // as silence. Resume it (the page already had a tap to start the check-in).
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const data = new Uint8Array(analyser.fftSize);

  let heardSpeech = false;
  let firstSpeechMs = null;
  let lastSpeechMs = null;
  let pauses = 0;
  let quietFor = 0;
  let elapsed = 0;
  let stopped = false;
  let timer = null;
  let peak = 0;
  const floorSamples = [];
  let threshold = MAX_THRESHOLD;

  function rms() {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / data.length);
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    try {
      source.disconnect();
      analyser.disconnect();
    } catch {
      // ignore
    }
    ctx.close().catch(() => {});
  }

  const noiseFloor = () => (floorSamples.length ? Math.min(...floorSamples) : 0);

  timer = setInterval(() => {
    if (stopped) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    elapsed += FRAME_MS;
    const level = rms();
    if (level > peak) peak = level;
    if (floorSamples.length < CALIBRATE_FRAMES) {
      floorSamples.push(level);
      if (floorSamples.length === CALIBRATE_FRAMES) threshold = thresholdFor(noiseFloor());
    }
    if (level >= threshold) {
      // A gap of more than 1.2 s inside the answer counts as one pause.
      if (heardSpeech && quietFor > PAUSE_MS) pauses += 1;
      if (firstSpeechMs === null) firstSpeechMs = elapsed;
      lastSpeechMs = elapsed;
      heardSpeech = true;
      quietFor = 0;
    } else {
      quietFor += FRAME_MS;
    }
    if (!heardSpeech && elapsed >= noSpeechMs) {
      stop();
      onNoSpeech && onNoSpeech();
    } else if (heardSpeech && quietFor >= Math.min(quietMs, endPauseFor(lastSpeechMs - firstSpeechMs))) {
      stop();
      onQuiet && onQuiet();
    } else if (elapsed >= maxMs) {
      stop();
      onMax && onMax(heardSpeech);
    }
  }, FRAME_MS);

  // Timing of the answer so far. Null when nothing was heard (never 0).
  function stats() {
    if (firstSpeechMs === null) return { speechSeconds: null, latencySeconds: null, pauses: null };
    return {
      speechSeconds: Math.round(((lastSpeechMs - firstSpeechMs) / 1000) * 10) / 10,
      latencySeconds: Math.round((firstSpeechMs / 1000) * 10) / 10,
      pauses,
    };
  }

  // Loudness of this turn, for deciding whether a "silent" turn is worth sending.
  function levels() {
    return { peak, noiseFloor: noiseFloor() };
  }

  return { stop, stats, levels };
}
