// Wind, kettle, clock, music box and small noises are made here, live, with the
// Web Audio API. The fire and the cat are real recordings (see snd/CREDITS.md):
// nothing calculated purrs like a cat.

let context = null;
let master = null; // calculated sounds
let recorded = null; // recordings, which are already mixed and need no squeezing
let out = null; // everything, on its way to the loudspeaker
let noiseBuffer = null;
let muted = false;
const waiting = [];

let level = 1; // the visitor's own volume: 1 is what the village was mixed for
const loudness = () => (muted ? 0 : level);
const adjust = () => {
  if (context) out.gain.setTargetAtTime(loudness(), context.currentTime, 0.06);
  report();
};

const listeners = [];
const report = () => listeners.forEach((listener) => listener());

function start() {
  if (context) {
    // iPhones also know "interrupted", for example after a call.
    if (context.state !== "running") context.resume().catch(() => {});
    return;
  }
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  // Without this, an iPhone stays silent whenever its ring switch is off.
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";
  } catch { /* older systems */ }
  context = new Context();
  context.addEventListener("statechange", report);
  out = gain(loudness());
  out.connect(context.destination);
  master = gain(1);
  master.connect(context.createDynamicsCompressor()).connect(out);
  recorded = gain(1);
  const guard = context.createDynamicsCompressor(); // only catches rare peaks
  guard.threshold.value = -5;
  guard.knee.value = 3;
  guard.ratio.value = 20;
  guard.attack.value = 0.002;
  guard.release.value = 0.12;
  recorded.connect(guard).connect(out);

  const seconds = 4;
  noiseBuffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  if (context.state !== "running") context.resume().catch(() => {});
  waiting.splice(0).forEach((job) => job());
  report();
}

// Browsers only allow sound after a touch, click or key press. The sound
// button is left out: it decides for itself what a press means.
for (const type of ["pointerup", "touchend", "keydown", "click"]) {
  addEventListener(type, (event) => {
    if (!event.target.closest?.("#sound")) start();
  }, { capture: true, passive: true });
}
document.addEventListener("visibilitychange", () => {
  // The fire may keep crackling in a background tab; that is the point of it.
  if (context && !document.hidden && context.state !== "running") context.resume().catch(() => {});
});

const whenReady = (job) => (context ? job() : waiting.push(job));

function noise() {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  source.start(0, Math.random() * 3);
  return source;
}

function filter(type, frequency, q = 0.7) {
  const node = context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

function gain(value) {
  const node = context.createGain();
  node.gain.value = value;
  return node;
}

function wobble(target, rate, depth) {
  const oscillator = context.createOscillator();
  oscillator.frequency.value = rate;
  const amount = gain(depth);
  oscillator.connect(amount).connect(target);
  oscillator.start();
}

/** A short filtered burst of noise: crackles, ticks, taps. */
function burst(output, { frequency, q = 1, length, volume, type = "bandpass", when = 0 }) {
  const now = context.currentTime + when;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer;
  const shape = gain(0);
  shape.gain.setValueAtTime(volume, now);
  shape.gain.exponentialRampToValueAtTime(0.0001, now + length);
  source.connect(filter(type, frequency, q)).connect(shape).connect(output);
  source.start(now, Math.random() * 3, length + 0.05);
}

// ---- recordings ------------------------------------------------------------

const tapes = new Map();
/** Loads a recording once. Gives null if it cannot be had, then it stays quiet. */
function tape(name) {
  if (!tapes.has(name)) {
    const loading = fetch(new URL(`../snd/${name}.mp3`, import.meta.url))
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(response.status)))
      .then((bytes) => new Promise((done, failed) => context.decodeAudioData(bytes, done, failed)))
      .catch(() => {
        tapes.delete(name);
        return null;
      });
    tapes.set(name, loading);
  }
  return tapes.get(name);
}

/** Plays a recording round and round. Each file goes on for a second after its
    loop, so that the seam lies away from the silence MP3 adds at both ends. */
const loopOf = (name, seconds) => async (output) => {
  const buffer = await tape(name);
  if (!buffer) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = 0.5;
  source.loopEnd = 0.5 + seconds;
  source.connect(output);
  source.start(0, 0.5 + Math.random() * (seconds - 1));
};

const MEWS = ["miau-1", "miau-2", "miau-3", "miau-4"];
let lastMew = "";

// ---- ambience: endless sounds with a volume ------------------------------

const recipes = {
  fire: loopOf("kaminfeuer", 32),
  purr: loopOf("schnurren", 8.192630385),
  doze: loopOf("doesen", 5.533628118),
  wind(output) {
    const body = filter("bandpass", 560, 1.3);
    const level = gain(1.1);
    noise().connect(body).connect(level).connect(output);
    wobble(body.frequency, 0.07, 190);
    wobble(body.frequency, 0.19, 70);
    wobble(level.gain, 0.11, 0.5);
    const whistle = gain(0.1);
    noise().connect(filter("bandpass", 1150, 14)).connect(whistle).connect(output);
    wobble(whistle.gain, 0.05, 0.09);
  },
  clock(output) {
    let tock = false;
    setInterval(() => {
      if (output.gain.value < 0.01) return;
      tock = !tock;
      burst(output, { frequency: tock ? 1500 : 2100, q: 9, length: 0.05, volume: 3 });
      burst(output, { frequency: 420, q: 3, length: 0.06, volume: 0.9 });
    }, 1000);
  },
  kettle(output) {
    const level = gain(0.4);
    noise().connect(filter("bandpass", 640, 1.2)).connect(level).connect(output);
    wobble(level.gain, 7.3, 0.12);
    wobble(level.gain, 0.13, 0.14);
    const bubble = () => {
      if (output.gain.value > 0.01) {
        const now = context.currentTime;
        const oscillator = context.createOscillator();
        const from = 260 + Math.random() * 380;
        oscillator.frequency.setValueAtTime(from, now);
        oscillator.frequency.exponentialRampToValueAtTime(from * 1.9, now + 0.05);
        const shape = gain(0.16);
        shape.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        oscillator.connect(shape).connect(output);
        oscillator.start(now);
        oscillator.stop(now + 0.07);
      }
      setTimeout(bubble, 40 + Math.random() * 260);
    };
    bubble();
  },
};

const recordings = new Set(["fire", "purr", "doze"]);
const running = new Map();

export const audio = {
  start,
  /** True once the browser really lets sound out. */
  get running() {
    return context?.state === "running";
  },
  onchange(listener) {
    listeners.push(listener);
  },
  get muted() {
    return muted;
  },
  set muted(value) {
    muted = value;
    adjust();
  },
  get level() {
    return level;
  },
  set level(value) {
    level = value;
    adjust();
  },

  get time() {
    return context ? context.currentTime : 0;
  },

  /** Sets the volume (0 to 1) of an endless sound, starting it if needed. */
  ambience(name, volume, fade = 0.4) {
    const entry = running.get(name) ?? { volume: 0, output: null };
    entry.volume = volume;
    entry.fade = fade;
    if (!running.has(name)) {
      running.set(name, entry);
      whenReady(() => {
        entry.output = gain(0);
        entry.output.connect(recordings.has(name) ? recorded : master);
        recipes[name](entry.output);
        entry.output.gain.setTargetAtTime(entry.volume, context.currentTime, entry.fade);
      });
    } else if (entry.output) {
      entry.output.gain.setTargetAtTime(volume, context.currentTime, fade);
    }
  },

  /** One tooth of a music box comb. `note` is a MIDI number. */
  pluck(note, { volume = 0.3, when = 0 } = {}) {
    if (!context) return;
    const now = context.currentTime + when;
    const frequency = 440 * 2 ** ((note - 69) / 12);
    for (const [ratio, level, length] of [
      [1, 1, 2.4],
      [2.01, 0.28, 1.3],
      [5.43, 0.12, 0.35],
      [9.1, 0.05, 0.12],
    ]) {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = frequency * ratio;
      const shape = gain(0);
      shape.gain.setValueAtTime(0, now);
      shape.gain.linearRampToValueAtTime(volume * level, now + 0.004);
      shape.gain.exponentialRampToValueAtTime(0.0001, now + length);
      oscillator.connect(shape).connect(master);
      oscillator.start(now);
      oscillator.stop(now + length + 0.05);
    }
  },

  /** A contented little mew, never the same one twice in a row. */
  async mew(volume = 0.6) {
    if (!context) return;
    const choices = MEWS.filter((name) => name !== lastMew);
    lastMew = choices[Math.floor(Math.random() * choices.length)];
    const buffer = await tape(lastMew);
    if (!buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + Math.random() * 0.08;
    source.connect(gain(volume)).connect(recorded);
    source.start();
  },

  /** Small everyday noises. */
  effect(name) {
    if (!context) return;
    const effects = {
      log: () => {
        burst(master, { frequency: 160, q: 1.2, length: 0.22, volume: 1.6 });
        for (let i = 0; i < 9; i++) {
          burst(master, { frequency: 1200 + Math.random() * 3000, q: 2, length: 0.04, volume: 0.35, when: 0.05 + Math.random() * 0.5 });
        }
      },
      snap: () => {
        burst(master, { frequency: 1300, q: 4, length: 0.035, volume: 0.9 });
        burst(master, { frequency: 420, q: 3, length: 0.07, volume: 0.7, when: 0.015 });
      },
      paper: () => {
        for (let i = 0; i < 5; i++) {
          burst(master, { frequency: 2600 + Math.random() * 1800, q: 0.7, length: 0.09, volume: 0.13, when: i * 0.06, type: "highpass" });
        }
      },
      step: () => burst(master, { frequency: 700, q: 0.8, length: 0.13, volume: 0.3 }),
      tap: () => burst(master, { frequency: 1900, q: 5, length: 0.03, volume: 0.4 }),
      whoosh: () => {
        const now = context.currentTime;
        const source = noise();
        const band = filter("bandpass", 300, 1.2);
        band.frequency.exponentialRampToValueAtTime(1800, now + 0.7);
        const shape = gain(0.0001);
        shape.gain.exponentialRampToValueAtTime(0.5, now + 0.25);
        shape.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
        source.connect(band).connect(shape).connect(master);
        source.stop(now + 1.2);
      },
    };
    effects[name]?.();
  },
};
