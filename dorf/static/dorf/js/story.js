import { $, $$, memory, text, say, silence, clamp, calm } from "./core.js";
import { audio } from "./audio.js";

const page = $("#story");
const paragraphs = $$("p:not(#caption)", page);

// ---- letter size ----------------------------------------------------------
let size = memory.get("letters", 21);
const resize = (change) => {
  size = clamp(size + change, 17, 33);
  page.style.setProperty("--letters", `${size}px`);
  memory.set("letters", size);
};
resize(0);
$("#smaller").addEventListener("click", () => resize(-2));
$("#larger").addEventListener("click", () => resize(2));

// ---- reading aloud ---------------------------------------------------------
// The stories were recorded beforehand, once with each voice. `cues` holds the
// second at which every paragraph begins; the first cue is the title.
const { cues, files } = JSON.parse($("#narration").textContent);
const button = $("#read");
const choices = $$("[name=voice]");
const narrator = new Audio();
narrator.preload = "none";

let voice = memory.get("voice", "frau") in files ? memory.get("voice", "frau") : "frau";
let reading = false;
let marked = -1;
let pending = null; // where the other voice goes on after a change during a pause
choices.forEach((choice) => (choice.checked = choice.value === voice));

const followVolume = () => {
  narrator.muted = audio.muted;
  narrator.volume = Math.min(1, audio.level);
};
followVolume();
audio.onchange(followVolume);

// The story waits while the visitor is in another tab, window or program. On
// phones and tablets it reads on, so that one can listen in bed with the screen
// locked. A page cannot tell a locked screen from a change of apps.
const pocket = matchMedia("(pointer: coarse)");
let interrupted = false;
let gone = false;
audio.onchange(() => {
  if (audio.away === gone) return;
  gone = audio.away;
  if (gone && !narrator.paused && !pocket.matches) {
    interrupted = true;
    narrator.pause();
  } else if (!gone && interrupted) {
    interrupted = false;
    narrator.play().catch(() => {}); // if a browser objects, the button goes on from here
  }
  if (!gone) marked = -1; // finds the spoken paragraph again
});

/** Loads the chosen recording and goes on from there. */
function play(from) {
  if (from !== null) narrator.src = `${files[voice]}#t=${from.toFixed(2)}`;
  narrator.play().catch((error) => error.name !== "AbortError" && failed());
}
function failed() {
  narrator.removeAttribute("src");
  say("unheard");
}

/** The title if the page is at its top, otherwise the first paragraph in view. */
function startingPoint() {
  const index = paragraphs.findIndex((p) => p.getBoundingClientRect().bottom > 80);
  return cues[voice][index > 0 ? index + 1 : 0];
}

function show() {
  button.textContent = text(reading ? "stop" : narrator.src ? "resume" : "read");
  // Fire and clock step back while somebody is reading.
  audio.ambience("fire", reading ? 0.17 : 0.5, 1);
  audio.ambience("clock", reading ? 0 : 0.22, 1);
  if (!reading) mark(-1);
}

function mark(index) {
  if (index === marked) return;
  marked = index;
  paragraphs.forEach((p, i) => p.classList.toggle("spoken", i === index));
  if (index < 0) return;
  const box = paragraphs[index].getBoundingClientRect();
  if (box.bottom > innerHeight - 60 || box.top < 60) {
    paragraphs[index].scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
  }
}

button.addEventListener("click", () => {
  if (reading) return narrator.pause();
  say("");
  if (audio.muted) silence(false); // whoever asks to be read to wants to hear it
  play(pending ?? (narrator.src ? null : startingPoint()));
  pending = null;
});
for (const choice of choices) {
  choice.addEventListener("change", () => {
    const before = cues[voice];
    const spoken = before.findLastIndex((start) => start <= narrator.currentTime + 0.05);
    voice = choice.value;
    memory.set("voice", voice);
    if (!narrator.src) return;
    // The other voice takes over at the beginning of the same paragraph.
    const start = cues[voice][Math.max(0, spoken)];
    if (reading) play(start);
    else pending = start;
  });
}
narrator.addEventListener("playing", () => {
  reading = true;
  show();
});
narrator.addEventListener("pause", () => {
  reading = false;
  show();
});
narrator.addEventListener("ended", () => {
  narrator.removeAttribute("src");
  pending = null;
  reading = false;
  show();
});
narrator.addEventListener("error", () => {
  if (!narrator.getAttribute("src")) return;
  reading = false;
  failed();
  show();
});
narrator.addEventListener("timeupdate", () => {
  if (reading) mark(cues[voice].findLastIndex((start) => start <= narrator.currentTime + 0.05) - 1);
});
if ("mediaSession" in navigator && window.MediaMetadata) {
  navigator.mediaSession.metadata = new MediaMetadata({ title: $("h1", page).textContent, artist: "Lichterdorf" });
}
