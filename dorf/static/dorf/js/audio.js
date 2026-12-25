// The wind, the music box and small noises are made here, live, with the Web
// Audio API. Fires, clocks, the cat, the kitchen and the quiet music are real
// recordings (see snd/CREDITS.md): nothing calculated purrs like a cat.

let context = null;
let master = null; // calculated sounds
let recorded = null; // recordings, which are already mixed and need no squeezing
let out = null; // everything, on its way to the loudspeaker
let noiseBuffer = null;
let muted = false;
const waiting = [];

let level = 1; // the visitor's own volume: 1 is what the village was mixed for
let away = false; // the visitor is in another tab, window or app
const loudness = () => (muted || away ? 0 : level);
const adjust = () => {
  if (context) out.gain.setTargetAtTime(loudness(), context.currentTime, 0.06);
  report();
};

const listeners = [];
const report = () => listeners.forEach((listener) => listener());

function start() {
  comeBack(); // whoever touches the page is here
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

// Nothing plays on while the visitor is somewhere else. Everything fades out,
// then stands still, and goes on from there when they come back.
let parting = 0;
function leave() {
  if (away) return;
  away = true;
  adjust();
  if (context) parting = setTimeout(() => context.suspend().catch(() => {}), 400);
}
function comeBack() {
  if (!away) return;
  away = false;
  clearTimeout(parting);
  if (context && context.state !== "running") context.resume().catch(() => {});
  adjust();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) leave();
  // Phones do not always say that the page has the focus again.
  else if (document.hasFocus() || matchMedia("(pointer: coarse)").matches) comeBack();
});
addEventListener("blur", () => setTimeout(() => document.hasFocus() || leave(), 250));
addEventListener("focus", comeBack);
addEventListener("pagehide", leave);
addEventListener("pageshow", (event) => event.persisted && comeBack());

/** Single sounds are left out while nobody listens: they would all come at once later. */
const unheard = () => !context || away;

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

const shakes = [];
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
    loop, so that the seam lies away from the silence MP3 adds at both ends.
    Music begins at its beginning, everything else somewhere. */
const loopOf = (name, seconds, music = false) => async (output) => {
  const buffer = await tape(name);
  if (!buffer) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = 0.5;
  source.loopEnd = 0.5 + seconds;
  source.connect(output);
  source.start(0, music ? 0.5 : 0.5 + Math.random() * (seconds - 1));
};

const MEWS = ["miau-1", "miau-2", "miau-3", "miau-4"];
let lastMew = "";
const BAKING = ["backen-1", "backen-2", "backen-3", "backen-4", "backen-5"];

// ---- ambience: endless sounds with a volume ------------------------------

const recipes = {
  fire: loopOf("kaminfeuer", 32),
  purr: loopOf("schnurren", 8.192630385),
  doze: loopOf("doesen", 5.533628118),
  clock: loopOf("standuhr", 4.1651875),
  clockwork: loopOf("uhrwerk", 4.0775),
  kettle: loopOf("kochtopf", 4.61034375),
  piano: loopOf("klavier", 129.22, true),
  guitar: loopOf("gitarre", 103.27, true),
  parlour: loopOf("stubenmusik", 96, true),
  bakery: loopOf("backklavier", 193.19233560090703, true),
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
  /** Somebody writes a few words, thinks, and writes on. */
  async pen(output) {
    const buffer = await tape("feder");
    if (!buffer) return;
    const write = (words) => {
      if (output.gain.value > 0.01 && !unheard()) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = 0.88 + Math.random() * 0.2;
        source.connect(output);
        source.start();
      }
      if (words > 1) setTimeout(write, 1500 + Math.random() * 500, words - 1);
      else setTimeout(write, 6000 + Math.random() * 11000, 1 + Math.floor(Math.random() * 3));
    };
    setTimeout(write, 2500, 2);
  },
  /** Now and then somebody strews sugar, takes a spoon or puts a bowl away. */
  async baking(output) {
    let last = -1;
    const work = async () => {
      const choices = BAKING.filter((_, i) => i !== last);
      const name = choices[Math.floor(Math.random() * choices.length)];
      last = BAKING.indexOf(name);
      const buffer = await tape(name);
      if (buffer && !unheard()) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = 0.94 + Math.random() * 0.1;
        source.connect(output);
        source.start();
      }
      setTimeout(work, 7000 + Math.random() * 9000);
    };
    setTimeout(work, 4000);
  },
};

const calculated = new Set(["wind"]);
const running = new Map();

export const audio = {
  start,
  /** True once the browser really lets sound out. */
  get running() {
    return context?.state === "running" || Boolean(context && away);
  },
  /** True while the visitor is in another tab, window or app. */
  get away() {
    return away;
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
        entry.output.connect(calculated.has(name) ? master : recorded);
        recipes[name](entry.output);
        entry.output.gain.setTargetAtTime(entry.volume, context.currentTime, entry.fade);
      });
    } else if (entry.output) {
      entry.output.gain.setTargetAtTime(volume, context.currentTime, fade);
    }
  },

  /** One tooth of a music box comb. `note` is a MIDI number. */
  pluck(note, { volume = 0.3, when = 0 } = {}) {
    if (unheard()) return;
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
    if (unheard()) return;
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

  /** Sleigh bells: every shake is a handful of small, bright bells, never quite
      together. Swells and fades over the given seconds. */
  sleighBells(seconds, volume) {
    if (unheard() || context.state !== "running") return;
    if (!shakes.length) {
      const rate = context.sampleRate;
      for (let n = 0; n < 4; n++) {
        const buffer = context.createBuffer(1, Math.round(rate * 0.5), rate);
        const data = buffer.getChannelData(0);
        for (let bell = 0; bell < 26; bell++) {
          const begin = Math.round(rate * 0.09 * Math.random() ** 1.6);
          const pitch = 2500 + Math.random() * 2300;
          const level = (0.25 + Math.random() * 0.75) / 26;
          const fade = 0.035 + Math.random() * 0.075;
          for (let i = begin; i < data.length; i++) {
            const t = (i - begin) / rate;
            const ring = Math.sin(6.2832 * pitch * t) + 0.55 * Math.sin(6.2832 * pitch * 1.52 * t) + 0.3 * Math.sin(6.2832 * pitch * 2.31 * t);
            data[i] += level * ring * Math.exp(-t / fade) * Math.min(1, t * 1500);
          }
        }
        shakes.push(buffer);
      }
    }
    for (let at = 0, i = 0; at < seconds; at += i % 2 ? 0.2 : 0.36, i++) {
      const source = context.createBufferSource();
      source.buffer = shakes[Math.floor(Math.random() * shakes.length)];
      source.playbackRate.value = 0.97 + Math.random() * 0.06;
      const swell = Math.sin(Math.PI * Math.min(1, (at + 0.3) / (seconds + 0.3))) ** 0.8;
      source.connect(gain(volume * swell * (i % 2 ? 0.6 : 1) * 3)).connect(master);
      source.start(context.currentTime + at + Math.random() * 0.015);
    }
  },

  /** Small everyday noises. */
  effect(name) {
    if (unheard()) return;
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
      snow: () => burst(master, { frequency: 900, q: 0.6, length: 0.09, volume: 0.07 }),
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
