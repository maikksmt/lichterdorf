import { $, data, memory, say, text, calm } from "./core.js";
import { audio } from "./audio.js";

// ---- letters from the village: a new one is on top every day --------------
const letter = $("#letter");
const now = new Date();
const today = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
let index = today % data.length;

function showLetter() {
  const { sender, paragraphs } = data[index];
  const body = $("div", letter);
  body.replaceChildren(...paragraphs.map((words) => {
    const p = document.createElement("p");
    p.textContent = words;
    return p;
  }));
  const signature = document.createElement("p");
  signature.className = "from";
  signature.textContent = sender;
  body.append(signature);
}
showLetter();
$("#another").addEventListener("click", () => {
  index = (index + 1) % data.length;
  audio.effect("paper");
  letter.classList.remove("arrive");
  void letter.offsetWidth;
  letter.classList.add("arrive");
  showLetter();
});

// ---- your own sheet --------------------------------------------------------
const sheet = $("#sheet");
const mine = $("#mine");
sheet.value = memory.get("draft", "");
sheet.addEventListener("input", () => memory.set("draft", sheet.value));

function send(way, sentence, noise, before) {
  const words = sheet.value.trim();
  if (!words) {
    say("blank");
    sheet.focus();
    return;
  }
  if (mine.dataset.way) return;
  before?.(words);
  audio.effect(noise);
  mine.dataset.way = way;
  setTimeout(() => {
    sheet.value = "";
    memory.set("draft", "");
    delete mine.dataset.way;
    say(sentence);
  }, calm.matches ? 50 : 2300);
}
$("#burn").addEventListener("click", () => send("burn", "burned", "log"));
$("#fly").addEventListener("click", () => send("fly", "flown", "whoosh"));
$("#keep").addEventListener("click", () =>
  send("keep", "kept", "paper", (words) => {
    memory.set("drawer", [{ words, date: Date.now() }, ...memory.get("drawer", [])]);
    showDrawer();
  }));

// ---- drawer ----------------------------------------------------------------
function showDrawer() {
  const list = $("#drawer");
  const letters = memory.get("drawer", []);
  list.replaceChildren(...letters.map((item, i) => {
    const entry = document.createElement("li");
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const date = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: "long" }).format(item.date);
    summary.textContent = date;
    const words = document.createElement("p");
    words.textContent = item.words;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "quiet";
    remove.textContent = text("remove");
    remove.addEventListener("click", () => {
      memory.set("drawer", memory.get("drawer", []).filter((_, k) => k !== i));
      showDrawer();
    });
    details.append(summary, words, remove);
    entry.append(details);
    return entry;
  }));
  if (!letters.length) {
    const empty = document.createElement("li");
    empty.className = "none";
    empty.textContent = text("drawer");
    list.append(empty);
  }
}
showDrawer();
