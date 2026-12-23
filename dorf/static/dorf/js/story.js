import { $, $$, memory, text, clamp, calm } from "./core.js";

const page = $("#story");
const paragraphs = $$("p", page);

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

// ---- reading aloud with the voice of the device ---------------------------
const button = $("#read");
const voice = window.speechSynthesis;
const { language } = document.body.dataset;
let current = -1;

if (voice) {
  button.hidden = false;
  voice.cancel();
  addEventListener("pagehide", () => voice.cancel());
  button.addEventListener("click", () => (current >= 0 ? stop() : speak(startingPoint())));
}

/** Begin with the first paragraph that is still on screen. */
function startingPoint() {
  const index = paragraphs.findIndex((p) => p.getBoundingClientRect().bottom > 80);
  return Math.max(0, index);
}

function stop() {
  current = -1;
  voice.cancel();
  button.textContent = text("read");
  for (const p of paragraphs) p.classList.remove("spoken");
}

function speak(index) {
  if (index >= paragraphs.length) return stop();
  current = index;
  button.textContent = text("stop");
  paragraphs.forEach((p, i) => p.classList.toggle("spoken", i === index));
  const box = paragraphs[index].getBoundingClientRect();
  if (box.bottom > innerHeight - 60 || box.top < 60) {
    paragraphs[index].scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
  }
  const words = new SpeechSynthesisUtterance(paragraphs[index].textContent);
  words.lang = language === "de" ? "de-DE" : "en-GB";
  const voices = voice.getVoices().filter((v) => v.lang.toLowerCase().startsWith(language));
  words.voice = voices.find((v) => v.localService && v.default) ?? voices.find((v) => v.localService) ?? voices[0] ?? null;
  words.rate = 0.92;
  words.onend = () => current === index && speak(index + 1);
  words.onerror = () => current === index && stop();
  voice.speak(words);
}
