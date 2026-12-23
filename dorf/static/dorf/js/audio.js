// Every sound in the village is made here, live, with the Web Audio API.
// There are no recordings to download.

let context = null;
let master = null;
let noiseBuffer = null;
let muted = false;
const waiting = [];

const VOLUME = 1;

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
  master = context.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  const limiter = context.createDynamicsCompressor();
  master.connect(limiter).connect(context.destination);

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

// ---- ambience: endless sounds with a volume ------------------------------

const recipes = {
  fire(output) {
    noise().connect(filter("lowpass", 210)).connect(gain(0.6)).connect(output);
    // Phone speakers cannot play the deep part, so the fire also breathes higher up.
    noise().connect(filter("bandpass", 750, 0.6)).connect(gain(0.16)).connect(output);
    const hiss = gain(0.05);
    noise().connect(filter("bandpass", 2600, 0.4)).connect(hiss).connect(output);
    wobble(hiss.gain, 0.31, 0.03);
    const crackle = () => {
      if (output.gain.value > 0.01) {
        const many = Math.random() < 0.18 ? 5 : 1;
        for (let i = 0; i < many; i++) {
          burst(output, {
            frequency: 900 + Math.random() * 3800,
            q: 2.5,
            length: 0.012 + Math.random() * 0.05,
            volume: 0.3 + Math.random() ** 3 * 2,
            when: i * Math.random() * 0.09,
          });
        }
      }
      setTimeout(crackle, 60 + Math.random() ** 2 * 900);
    };
    crackle();
  },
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
  purr(output) {
    // Low noise, chopped about 25 times a second, breathing in and out.
    const chop = gain(0.5);
    const breath = gain(0.6);
    noise().connect(filter("lowpass", 260)).connect(chop).connect(breath).connect(output);
    noise().connect(filter("bandpass", 620, 0.7)).connect(gain(0.5)).connect(chop);
    wobble(chop.gain, 25.5, 0.5);
    wobble(breath.gain, 0.42, 0.35);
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
    if (context) master.gain.setTargetAtTime(muted ? 0 : VOLUME, context.currentTime, 0.08);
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
        entry.output.connect(master);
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
