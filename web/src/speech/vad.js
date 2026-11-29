// Voice-activity detection with an AnalyserNode RMS threshold (spec 2.9 B).
// Calls onQuiet after `quietMs` of continuous silence once speech started,
// onNoSpeech when nothing was heard within `noSpeechMs`, onMax at `maxMs`.
// Call stop() to release the AudioContext and the timer.

const RMS_THRESHOLD = 0.02;
const FRAME_MS = 100;
const PAUSE_MS = 1200;

export function monitorVad(
  stream,
  { onQuiet, onNoSpeech, onMax, quietMs = 3000, noSpeechMs = 8000, maxMs = 60000 } = {}
) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) {
    throw new Error("vad-unsupported");
  }
  const ctx = new Ctx();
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

  timer = setInterval(() => {
    if (stopped) return;
    elapsed += FRAME_MS;
    const level = rms();
    if (level >= RMS_THRESHOLD) {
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
    } else if (heardSpeech && quietFor >= quietMs) {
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

  return { stop, stats };
}
