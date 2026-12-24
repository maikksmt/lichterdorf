import { $, $$, memory, say, text, fit, loop, at, clamp, calm } from "./core.js";
import { audio } from "./audio.js";

// Fifteen teeth on the comb: C to C'' without black keys. Row 0 is the lowest.
const SCALE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
const ROWS = SCALE.length;
const LETTERS = "CDEFGAB";
const OCTAVE_UP = 12;

// Old songs in the public domain. "G3" is the note G for three steps, "c" is a
// C one octave higher, "-" is a rest.
const songs = {
  silent: { tempo: 4.2, notes: `G3 A1 G2 E6 G3 A1 G2 E6 d4 d2 B6 c4 c2 G6 A4 A2 c3 B1 A2 G3 A1 G2 E6
    A4 A2 c3 B1 A2 G3 A1 G2 E6 d4 d2 f3 d1 B2 c6 e6 c2 G2 E2 G3 F1 D2 C10` },
  tree: { tempo: 7, notes: `G2 c3 c1 c4 d4 e3 e1 e6 e2 d2 e2 f4 B4 d4 c4 -2 g2 g2 e2 a6 g2 g2 f2 f6 f2
    f2 d2 g6 f2 f2 e2 e4 -2 G2 c3 c1 c4 d4 e3 e1 e6 e2 d2 e2 f4 B4 d4 c8` },
  bells: { tempo: 6.4, notes: `E2 E2 E4 E2 E2 E4 E2 G2 C3 D1 E8 F2 F2 F3 F1 F2 E2 E2 E1 E1 E2 D2 D2 E2 D4 G4
    E2 E2 E4 E2 E2 E4 E2 G2 C3 D1 E8 F2 F2 F3 F1 F2 E2 E2 E1 E1 G2 G2 F2 D2 C8` },
  twinkle: { tempo: 4, notes: `c2 c2 g2 g2 a2 a2 g4 f2 f2 e2 e2 d2 d2 c4 g2 g2 f2 f2 e2 e2 d4 g2 g2 f2 f2 e2 e2 d4
    c2 c2 g2 g2 a2 a2 g4 f2 f2 e2 e2 d2 d2 c6` },
  joy: { tempo: 4.6, notes: `e2 e2 f2 g2 g2 f2 e2 d2 c2 c2 d2 e2 e3 d1 d4 e2 e2 f2 g2 g2 f2 e2 d2 c2 c2 d2 e2 d3 c1 c4
    d2 d2 e2 c2 d2 e1 f1 e2 c2 d2 e1 f1 e2 d2 c2 d2 G4 e2 e2 f2 g2 g2 f2 e2 d2 c2 c2 d2 e2 d3 c1 c6` },
  lullaby: { tempo: 3.6, notes: `E1 E1 G3 E1 E2 G4 E1 G1 c2 B3 A1 A2 G2 D1 E1 F2 D2 D1 E1 F4 D1 F1 B1 A1 G2 B2 c4 C1 C1
    c4 A1 F1 G4 E1 C1 F2 G2 A2 G4 C1 C1 c4 A1 F1 G4 E1 C1 F2 E2 D2 C8` },
  joyful: { tempo: 4.2, notes: `G4 A4 G3 F1 E2 F2 G4 A4 G3 F1 E2 F2 G4 G4 A4 B2 c2 B4 A4 G8 D3 E1 D2 E2 F3 G1 F4 E3 F1 E2 F2 G3 A1
    G4 c2 B2 A2 G2 c2 A2 G2 F2 E4 D4 C8` },
  children: { tempo: 4, notes: `G1 G2 E1 G1 G2 E1 G1 F2 D1 F1 E2 -1 G1 G2 E1 G1 G2 E1 G1 F2 D1 F1 E2 -1 E1 D2 D1 D1 F2 F1 F1 E2 E1
    E1 A2 -1 A1 G2 G1 G1 c2 G1 E1 G2 F1 D1 C4` },
  everyyear: { tempo: 3.8, notes: `G3 A1 G2 F2 E4 D4 C2 D1 E1 F2 E2 D6 -2 E2 G2 A2 G2 c4 B2 A2 G2 F1 E1 F2 G2 E6 -2` },
  sweeter: { tempo: 7, notes: `E3 E1 E2 E2 D2 E2 G6 D6 D3 D1 D2 D2 C2 D2 E10 -2 G3 G1 G2 G2 E2 C2 c6 A6 G3 A1 G2 G2 F2 D2 C10 -2 D3
    D1 D2 E2 E2 E2 G3 F1 D2 E6 D3 D1 D2 E2 E2 E2 G3 F1 D2 E6 G3 F1 E2 E2 D2 C2 c6 A6 G3 A1 G2 G2 F2 D2
    C10 -2` },
  tomorrow: { tempo: 4.6, notes: `c2 G2 A2 G2 A1 c1 B1 d1 c2 G2 e2 e1 f1 g2 e2 f2 e2 d4 c2 G2 A2 G2 A1 c1 B1 d1 c2 G2 e2 e1 f1 g2 e2
    f2 e2 d4 f2 f2 a2 a2 d2 d2 g4 c2 c2 f2 f2 e1 d1 c1 B1 c4` },
  wish: { tempo: 5.2, notes: `G2 c2 c1 d1 c1 B1 A2 A2 A2 d2 d1 e1 d1 c1 B2 G2 G2 e2 e1 f1 e1 d1 c2 A2 G1 G1 A2 d2 B2 c4 G2 c2 c2
    c2 B4 B2 c2 B2 A2 G4 d2 e2 d1 d1 c1 c1 g2 e2 G1 G1 A2 d2 B2 c6` },
  world: { tempo: 6.6, notes: `c4 B3 A1 G6 F2 E4 D4 C6 G2 A6 A2 B6 B2 c6 c2 c2 B2 A2 G2 G3 F1 E2 c2 c2 B2 A2 G2 G3 F1 E2 E2 E2 E2
    E2 E1 F1 G6 F1 E1 D2 D2 D2 D1 E1 F6 E1 D1 C2 c4 A2 G3 F1 E2 F2 E4 D4 C8` },
  noel: { tempo: 4, notes: `E1 D1 C3 D1 E1 F1 G4 A1 B1 c2 B2 A2 G4 A1 B1 c2 B2 A2 G2 A2 B2 c2 G2 F2 E4 E1 D1 C3 D1 E1 F1 G4 A1
    B1 c2 B2 A2 G4 A1 B1 c2 B2 A2 G2 A2 B2 c2 G2 F2 E4 E1 D1 C3 D1 E1 F1 G4 c1 B1 A4 A2 G4 G2 c2 B2 A2
    G2 A2 B2 c2 G2 F2 E6` },
  snowflake: { tempo: 3.8, notes: `E1 F1 G2 G2 A2 D2 D2 D1 E1 F2 F2 G2 E4 E1 F1 G2 G2 c2 B2 A2 G1 F1 E2 F2 D2 C6` },
  moon: { tempo: 3, notes: `C2 D2 C2 F2 E2 D4 C2 E2 E2 E2 A2 G2 F4 E2 E2 E2 E2 F2 E2 D6 C2 D2 C2 F2 E2 D4 C2 E2 E2 E2 A2 G2 F4
    E2 E2 E2 E2 F2 E2 D2 D2 C4` },
  stars: { tempo: 3.4, notes: `C1 D1 E2 E2 F1 D1 A1 G1 G2 E1 G1 G1 F1 F2 G1 F1 E4 C1 D1 E2 E2 F1 D1 A1 G1 G2 E1 G1 G1 F1 F2 G1 F1
    E4 G1 E1 E1 D1 D2 A1 F1 F1 E1 E2 G1 E1 E1 D1 D2 A1 F1 F1 E1 E2 C1 D1 E2 E2 F1 D1 A2 G2 E1 G1 G1 F1
    F2 G1 F1 E6` },
  syne: { tempo: 4.4, notes: `G2 c3 B1 c2 e2 d3 c1 d2 e1 d1 c3 c1 e2 g2 a6 a2 g3 e1 e2 c2 d3 c1 d2 e1 d1 c3 A1 A2 G2 c6 a2 g3 e1
    e2 c2 d3 c1 d2 a2 g3 e1 e2 g2 a6 a2 g3 e1 e2 c2 d3 c1 d2 e1 d1 c3 A1 A2 G2 c6` },
};

let holes = new Set(); // step * ROWS + row
let steps = 64;
let position = 0; // in steps, at the comb
let playing = false;
let tempo = 4;
let song = null;
const ringing = new Float32Array(ROWS);

function parse(source) {
  let step = 0;
  const result = new Set();
  for (const token of source.trim().split(/\s+/)) {
    const letter = token[0];
    if (letter !== "-") {
      const row = LETTERS.indexOf(letter.toUpperCase()) + (letter === letter.toUpperCase() ? 0 : 7);
      result.add(step * ROWS + row);
    }
    step += +token.slice(1);
  }
  return { holes: result, length: step };
}

const lengthFor = (last) => Math.max(48, Math.ceil((last + 1) / 8) * 8);

function load(id) {
  song = id;
  position = 0;
  if (id === "blank") {
    holes = new Set();
    steps = 64;
    say("blank");
  } else {
    const parsed = parse(songs[id].notes);
    holes = parsed.holes;
    steps = lengthFor(parsed.length - 1);
    setTempo(songs[id].tempo);
    $("#caption").textContent = "";
  }
  markSong();
  draw();
}
const markSong = () => {
  for (const button of $$("[data-song]")) button.setAttribute("aria-pressed", String(button.dataset.song === song));
};
function setTempo(value) {
  tempo = value;
  $("#tempo").value = value;
}

// ---- link in the address: tempo, then two characters per step and one per row
const encode = () =>
  `#m=${Math.round(tempo * 10)}.${[...holes].sort((a, b) => a - b).map((hole) =>
    Math.floor(hole / ROWS).toString(36).padStart(2, "0") + (hole % ROWS).toString(36)).join("")}`;
function decode(hash) {
  const match = /^#m=(\d{2,3})\.((?:[0-9a-z]{2}[0-9a-e]){1,900})$/.exec(hash);
  if (!match) return false;
  holes = new Set();
  let last = 0;
  for (const [, step, row] of match[2].matchAll(/(..)(.)/g)) {
    const s = parseInt(step, 36);
    holes.add(s * ROWS + parseInt(row, 36));
    last = Math.max(last, s);
  }
  steps = lengthFor(last);
  setTempo(clamp(match[1] / 10, 2, 9));
  return true;
}

// ---- drawing --------------------------------------------------------------
const canvas = $("#paper");
let width = 0, height = 0, cell = 26, comb = 0, rowHeight = 20, pen;
const xOf = (step) => comb + (step - position) * cell;
const yOf = (row) => 18 + (ROWS - 1 - row + 0.5) * rowHeight;
fit(canvas, (w, h, context) => {
  pen = context;
  width = w;
  height = h;
  rowHeight = (h - 36) / ROWS;
  cell = w < 600 ? 24 : 28;
  comb = Math.round(w * 0.16);
  draw();
});

function draw() {
  if (!pen) return;
  pen.fillStyle = "#173f49";
  pen.fillRect(0, 0, width, height);
  const left = Math.max(-2, xOf(-0.5)), right = Math.min(width + 2, xOf(steps));
  pen.fillStyle = "#fbf1da";
  pen.fillRect(left, 6, right - left, height - 12);
  const first = Math.max(0, Math.floor(position - comb / cell) - 1);
  const last = Math.min(steps - 1, Math.ceil(position + (width - comb) / cell) + 1);
  pen.fillStyle = "#f1e2c0";
  for (let s = first; s <= last; s++) {
    if (Math.floor(s / 4) % 2) pen.fillRect(xOf(s) - cell / 2, 6, cell, height - 12);
  }
  pen.strokeStyle = "#dcc798";
  pen.lineWidth = 1;
  for (let row = 0; row < ROWS; row++) {
    pen.beginPath();
    pen.moveTo(left, Math.round(yOf(row)) + 0.5);
    pen.lineTo(right, Math.round(yOf(row)) + 0.5);
    pen.stroke();
  }
  const radius = Math.min(cell, rowHeight) * 0.4;
  for (const hole of holes) {
    const step = Math.floor(hole / ROWS);
    if (step < first || step > last) continue;
    pen.fillStyle = step < position - 0.05 ? "#a88f63" : "#1f5560";
    pen.beginPath();
    pen.arc(xOf(step), yOf(hole % ROWS), radius, 0, 7);
    pen.fill();
  }
  // The comb: one brass tooth per note, bending when it rings.
  pen.fillStyle = "#b08a45";
  pen.fillRect(comb - 5, 0, 10, height);
  pen.fillStyle = "#efd391";
  pen.fillRect(comb - 5, 0, 4, height);
  for (let row = 0; row < ROWS; row++) {
    const glow = ringing[row];
    pen.fillStyle = glow > 0.02 ? "#b8434d" : "#7a5d2c";
    pen.beginPath();
    pen.arc(comb, yOf(row), 3.5 + glow * radius, 0, 7);
    pen.fill();
  }
}

// ---- playing --------------------------------------------------------------
function advance(amount) {
  const before = position;
  position += amount;
  for (let step = Math.max(0, Math.ceil(before)); step < position && step < steps; step++) {
    for (let row = 0; row < ROWS; row++) {
      if (!holes.has(step * ROWS + row)) continue;
      audio.pluck(SCALE[row] + OCTAVE_UP, { volume: 0.42 });
      ringing[row] = 1;
    }
  }
  if (position >= steps) position = -1.5; // the strip is glued into a loop
}

let angle = 0, turning = null;
loop((time, delta) => {
  if (playing && !turning) {
    advance(tempo * delta);
    angle += delta * tempo * 0.9;
  }
  let busy = playing || turning;
  for (let row = 0; row < ROWS; row++) {
    if (ringing[row] > 0.01) busy = true;
    ringing[row] = Math.max(0, ringing[row] - delta * 3);
  }
  if (!busy) return;
  $("#arm").setAttribute("transform", `rotate(${(angle * 57.3).toFixed(1)})`);
  draw();
});

function play(on) {
  playing = on;
  audio.ambience("clockwork", on ? 0 : 0.2, on ? 0.2 : 1.5); // the workshop holds its breath
  if (on && position > lastHole() + 2) position = -1.5;
  $("#play").textContent = text(on ? "stop" : "play");
}
const lastHole = () => Math.max(0, ...[...holes].map((hole) => Math.floor(hole / ROWS)));
$("#play").addEventListener("click", () => {
  if (!holes.size) return say("blank");
  play(!playing);
});

const crank = $("#crank");
const direction = (event) => {
  const box = crank.getBoundingClientRect();
  return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2);
};
crank.addEventListener("pointerdown", (event) => {
  crank.setPointerCapture(event.pointerId);
  turning = { last: direction(event) };
  if (playing) play(false);
});
crank.addEventListener("pointermove", (event) => {
  if (!turning) return;
  const now = direction(event);
  let change = now - turning.last;
  if (change > Math.PI) change -= 2 * Math.PI;
  if (change < -Math.PI) change += 2 * Math.PI;
  turning.last = now;
  angle += change;
  if (change > 0) advance(change * 1.1);
});
for (const type of ["pointerup", "pointercancel"]) crank.addEventListener(type, () => (turning = null));

// ---- punching and leafing -------------------------------------------------
let grip = null;
canvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  canvas.setPointerCapture(event.pointerId);
  grip = { ...at(event, canvas), position, moved: false };
});
canvas.addEventListener("pointermove", (event) => {
  if (!grip) return;
  const point = at(event, canvas);
  if (Math.abs(point.x - grip.x) > 8) grip.moved = true;
  if (grip.moved) {
    if (playing) play(false);
    position = clamp(grip.position - (point.x - grip.x) / cell, 0, steps - 1);
    draw();
  }
});
canvas.addEventListener("pointercancel", () => (grip = null));
canvas.addEventListener("pointerup", (event) => {
  if (grip && !grip.moved) {
    const point = at(event, canvas);
    const step = Math.round(position + (point.x - comb) / cell);
    const row = ROWS - 1 - Math.floor((point.y - 18) / rowHeight);
    if (step >= 0 && step < steps && row >= 0 && row < ROWS) {
      const hole = step * ROWS + row;
      if (!holes.delete(hole)) {
        holes.add(hole);
        audio.pluck(SCALE[row] + OCTAVE_UP, { volume: 0.42 });
        ringing[row] = 1;
        if (step >= steps - 4 && steps < 288) steps += 16;
      }
      song = null;
      markSong();
      memory.set("tune", encode());
      draw();
    }
  }
  grip = null;
});
canvas.addEventListener("wheel", (event) => {
  const amount = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0;
  if (!amount) return;
  event.preventDefault();
  position = clamp(position + amount / cell, 0, steps - 1);
  draw();
}, { passive: false });

for (const button of $$("[data-song]")) {
  button.addEventListener("click", () => {
    load(button.dataset.song);
    play(button.dataset.song !== "blank");
    // The list of songs is long: bring the whole machine into view.
    $(".machine").scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
  });
}
$("#tempo").addEventListener("input", (event) => (tempo = +event.target.value));
$("#share").addEventListener("click", async () => {
  if (!holes.size) return say("blank");
  const link = location.href.split("#")[0] + encode();
  try {
    await navigator.clipboard.writeText(link);
    say("copied");
  } catch {
    $("#caption").textContent = `${text("link")} ${link}`;
  }
});

if (!decode(location.hash) && !decode(memory.get("tune", ""))) load("silent");
draw();
