// Shared by every page: small helpers, memory on this device, sound switch.
import { audio } from "./audio.js";

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** localStorage that never throws (private windows, full disk, blocked). */
export const memory = {
  get(key, fallback = null) {
    try {
      return JSON.parse(localStorage.getItem(`lichterdorf:${key}`)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`lichterdorf:${key}`, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

const json = (id) => {
  const node = document.getElementById(id);
  return node ? JSON.parse(node.textContent) : {};
};
export const data = json("data");
const texts = json("texts");

/** A sentence in the page's language, with {placeholders} filled in. */
export const text = (key, values = {}) =>
  (texts[key] ?? "").replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");

/** Shows a sentence in the room's caption; screen readers hear it too. */
export function say(key, values) {
  const caption = $("#caption");
  const sentence = text(key, values);
  if (caption && caption.textContent !== sentence) caption.textContent = sentence;
}

export const random = (min, max) => min + Math.random() * (max - min);
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Runs `draw(seconds, delta)` while the tab is visible: on every frame of the
    screen, or only `fps` times a second to save power. */
export function loop(draw, fps) {
  let last = performance.now();
  let due = last;
  const frame = (now) => {
    if (fps) {
      if (now < due - 2) return requestAnimationFrame(frame);
      due = Math.max(due + 1000 / fps, now);
    }
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    draw(now / 1000, delta);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Keeps a canvas sharp at its CSS size and calls back when that changes. */
export function fit(canvas, onResize) {
  const context = canvas.getContext("2d");
  const resize = () => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    onResize?.(width, height, context);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  return context;
}

/** Pointer position relative to an element. */
export function at(event, element) {
  const box = element.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

// ---- every page ----------------------------------------------------------

// The slider goes from 0 to 100. At 70 everything sounds as it was mixed;
// visitors start more quietly and can turn it up.
const QUIET = 30;
const soundButton = $("#sound");
const panel = $("#loudness");
const slider = $("#volume");
const switchOff = $("#mute");
const levelOf = (value) => (value / 70) ** 1.5;
audio.level = levelOf(memory.get("volume", QUIET));
audio.muted = memory.get("silent", false);

function showSound() {
  const waiting = !audio.muted && !audio.running;
  soundButton.classList.toggle("waiting", waiting);
  soundButton.classList.toggle("off", audio.muted || audio.level === 0);
  $("span", soundButton).textContent = waiting ? soundButton.dataset.start : soundButton.dataset.name;
  switchOff.textContent = audio.muted ? switchOff.dataset.on : switchOff.dataset.off;
}
function openPanel(open) {
  panel.hidden = !open;
  soundButton.setAttribute("aria-expanded", String(open));
}
export function silence(silent) {
  audio.muted = silent;
  memory.set("silent", silent);
}
if (soundButton) {
  slider.value = memory.get("volume", QUIET);
  showSound();
  audio.onchange(showSound);
  soundButton.addEventListener("click", () => {
    // The first press starts the sound, later ones open the volume control.
    const first = !audio.running && !audio.muted;
    audio.start();
    if (!first) openPanel(panel.hidden);
    showSound();
  });
  slider.addEventListener("input", () => {
    if (audio.muted) silence(false);
    audio.level = levelOf(slider.value);
    memory.set("volume", Number(slider.value));
  });
  switchOff.addEventListener("click", () => silence(!audio.muted));
  addEventListener("pointerdown", (event) => {
    if (!panel.hidden && !event.target.closest("#loudness, #sound")) openPanel(false);
  });
  addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return;
    openPanel(false);
    soundButton.focus();
  });
}

/** What can be heard quietly in the background of each place. */
const surroundings = {
  village: { wind: 0.15 },
  sternwarte: { piano: 0.6 },
  lesestube: { fire: 0.5, clock: 0.22 },
  katzenhaus: { fire: 0.4 },
  backstube: { bakery: 0.34, baking: 0.34 },
  spieluhr: { clockwork: 0.2 },
  puzzlezimmer: { guitar: 0.6 },
  poststube: { parlour: 0.5, pen: 0.4 },
};
const place = document.body.dataset.room ?? document.body.className;
for (const [name, volume] of Object.entries(surroundings[place] ?? {})) audio.ambience(name, volume, 1);

$("#language")?.addEventListener("click", (event) => {
  memory.set("language", event.currentTarget.hreflang);
});

const room = document.body.dataset.room;
if (room) {
  const visited = new Set(memory.get("visited", []));
  visited.add(room);
  memory.set("visited", [...visited]);
}

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register(document.body.dataset.worker).catch(() => {});
}
