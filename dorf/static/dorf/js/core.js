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

/** Runs `draw(seconds, delta)` every frame while the tab is visible. */
export function loop(draw) {
  let last = performance.now();
  const frame = (now) => {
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

const soundButton = $("#sound");
function showSound() {
  soundButton.setAttribute("aria-pressed", String(!audio.muted));
}
audio.muted = memory.get("muted", false);
if (soundButton) {
  showSound();
  soundButton.addEventListener("click", () => {
    audio.muted = !audio.muted;
    memory.set("muted", audio.muted);
    showSound();
  });
}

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
