import { $, data, memory, say, text, calm } from "./core.js";
import { audio } from "./audio.js";
import "./postkarte.js";

// ---- letters: a new one is on top every day ------------------------------
const letter = $("#letter");
const now = new Date();
const today = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
const date = `${now.getMonth() + 1}-${now.getDate()}`.replace(/\d+/g, (part) => part.padStart(2, "0"));

/** Today's order: a letter kept for this very day comes first. */
function pile(letters) {
  const everyday = letters.filter(({ day }) => !day);
  const start = today % everyday.length;
  return [...letters.filter(({ day }) => day === date), ...everyday.slice(start), ...everyday.slice(0, start)];
}
const piles = { village: pile(data.village), old: pile(data.old) };
const next = { village: 0, old: 0 };

function element(name, words, className) {
  const node = document.createElement(name);
  node.textContent = words;
  if (className) node.className = className;
  return node;
}

function showLetter(from) {
  const { title, sender, paragraphs } = piles[from][next[from]];
  next[from] = (next[from] + 1) % piles[from].length;
  const parts = paragraphs.map((words) => {
    if (!words.includes("\n")) return element("p", words);
    const stanza = element("p", "", "stanza");
    stanza.append(...words.split("\n").map((line) => element("span", line)));
    return stanza;
  });
  if (title) parts.unshift(element("h3", title));
  $("div", letter).replaceChildren(...parts, element("p", sender, "from"));
}
showLetter("village");

function bring(from) {
  audio.effect("paper");
  letter.classList.remove("arrive");
  showLetter(from);
  // After a long letter the buttons are far down: start reading at the top.
  if (letter.getBoundingClientRect().top < 0) {
    letter.scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" });
  }
  letter.classList.add("arrive");
}
$("#another").addEventListener("click", () => bring("village"));
$("#old").addEventListener("click", () => bring("old"));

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
