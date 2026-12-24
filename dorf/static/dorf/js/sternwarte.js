import { $, $$, data, memory, say, text, random } from "./core.js";
import { audio } from "./audio.js";

const SVG = "http://www.w3.org/2000/svg";
const make = (name, attributes, parent) => {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
};
const sky = $("#sky");
// In G, like the piano that plays in here.
const pentatonic = [71, 74, 76, 79, 81, 83, 86, 88, 91, 93];

for (let i = 0; i < 620; i++) {
  make("circle", { cx: random(-600, 1600).toFixed(0), cy: random(-500, 1100).toFixed(0), r: random(0.5, 1.7).toFixed(1), opacity: random(0.2, 0.65).toFixed(2) }, $("#dust"));
}

/** Real star positions (hours, degrees) flattened the way we see them, east on the left. */
function project(stars) {
  const rad = Math.PI / 180;
  const vectors = stars.map(([hours, degrees]) => {
    const a = hours * 15 * rad, d = degrees * rad;
    return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  });
  const sum = vectors.reduce((m, v) => m.map((x, i) => x + v[i]), [0, 0, 0]);
  const a0 = Math.atan2(sum[1], sum[0]), d0 = Math.atan2(sum[2], Math.hypot(sum[0], sum[1]));
  const flat = stars.map(([hours, degrees]) => {
    const a = hours * 15 * rad - a0, d = degrees * rad;
    const k = 2 / (1 + Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a));
    return { x: -k * Math.cos(d) * Math.sin(a), y: -k * (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) };
  });
  const xs = flat.map((p) => p.x), ys = flat.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(720 / (x1 - x0), 440 / (y1 - y0));
  return flat.map((p, i) => ({
    x: 500 + (p.x - (x0 + x1) / 2) * scale,
    y: 300 + (p.y - (y0 + y1) / 2) * scale,
    size: Math.max(4, 11 - stars[i][2] * 1.9),
  }));
}

/** The part of the sky that can be seen, a little inside its edges. */
function view() {
  const box = sky.parentElement.getBoundingClientRect(), back = sky.getScreenCTM().inverse();
  const a = new DOMPoint(box.left, box.top).matrixTransform(back), b = new DOMPoint(box.right, box.bottom).matrixTransform(back);
  return { x: a.x + 45, y: a.y + 45, width: b.x - a.x - 90, height: b.y - a.y - 90 };
}
/** Moves and shrinks stars into a frame, but only if some lie outside. */
function into(frame, stars, all = stars) {
  const xs = stars.map((p) => p.x), ys = stars.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (x0 >= frame.x && y0 >= frame.y && x1 <= frame.x + frame.width && y1 <= frame.y + frame.height) return all;
  const scale = Math.min(1, frame.width / (x1 - x0 || 1), frame.height / (y1 - y0 || 1));
  return all.map((p) => ({
    x: frame.x + frame.width / 2 + (p.x - (x0 + x1) / 2) * scale,
    y: frame.y + frame.height / 2 + (p.y - (y0 + y1) / 2) * scale,
    size: p.size,
  }));
}
function ownStars() {
  const points = [], { x, y, width, height } = view();
  for (let tries = 0; points.length < 60 && tries < 6000; tries++) {
    const p = { x: random(x, x + width), y: random(y, y + height), size: 4 + 6 * Math.random() ** 2 };
    if (points.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 92)) points.push(p);
  }
  return points;
}

let ink = null, draft = null, steps = [];
/** Remembers the own sky as it is, so that the next change can be taken back. */
function keep() {
  steps.push({ points, drawn: new Set(drawn), selected });
  if (steps.length > 200) steps.shift();
  $("#undo").disabled = false;
}
function dye(colour) {
  ink = colour;
  for (const pot of $$("[data-ink]")) pot.setAttribute("aria-pressed", String(pot.dataset.ink === colour));
  $("#lines").style.setProperty("--thread", colour);
}

let mode, points = [], wanted = new Set(), drawn = new Set(), selected = null, dragging = null;
const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const finished = new Set(memory.get("figures", []));

function markTabs() {
  for (const tab of $$("[data-figure]")) {
    tab.setAttribute("aria-pressed", String(tab.dataset.figure === mode));
    tab.classList.toggle("done", finished.has(tab.dataset.figure));
  }
}

function open(id) {
  if (mode === "own") draft = { points, drawn, name: $("#title").value, ink };
  mode = id;
  selected = null;
  drawn = new Set();
  $("#tale").hidden = true;
  $("#own").hidden = id !== "own";
  sky.classList.remove("complete");
  if (id === "own") {
    const saved = memory.get("constellation");
    const before = draft ?? (saved?.sky && {
      points: saved.sky.map(([x, y, size]) => ({ x, y, size })),
      drawn: new Set(saved.lines.map(([a, b]) => key(a, b))),
      name: saved.name,
      ink: saved.ink,
    });
    points = before ? into(view(), before.points) : ownStars();
    drawn = before?.drawn ?? new Set();
    $("#title").value = before?.name ?? "";
    dye(before?.ink ?? $("[data-ink]").dataset.ink);
    steps = [];
    $("#undo").disabled = true;
    wanted = null;
    say("own");
  } else {
    const figure = data.find((item) => item.id === id);
    points = project(figure.stars);
    wanted = new Set(figure.lines.map(([a, b]) => key(a, b)));
    $("#lines").style.removeProperty("--thread");
    say("start");
  }
  markTabs();
  paintStars();
  paintLines();
}

function paintLines(fresh) {
  const group = $("#lines");
  group.replaceChildren();
  for (const id of wanted ?? []) {
    if (!drawn.has(id)) segment(id, "hint");
  }
  for (const id of drawn) segment(id, id === fresh ? "fresh" : "");
  function segment(id, name) {
    const [a, b] = id.split("-").map((i) => points[i]);
    make("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: name, pathLength: 1 }, group);
  }
}

function paintStars() {
  const group = $("#points");
  group.replaceChildren();
  points.forEach((p, i) => {
    const star = make("g", { role: "button", tabindex: 0, "aria-label": text("star", { n: i + 1 }), "aria-pressed": false, transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})` }, group);
    make("circle", { r: 40, class: "reach" }, star);
    make("circle", { r: p.size * 2.4, class: "shine" }, star);
    make("circle", { r: p.size, class: "core" }, star);
    star.dataset.star = i;
    star.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      touch(i);
    });
  });
}

function select(i) {
  selected = i;
  for (const star of $$("[data-star]")) star.setAttribute("aria-pressed", String(+star.dataset.star === i));
}

function touch(i) {
  audio.pluck(pentatonic[Math.min(9, Math.max(0, Math.round((600 - points[i].y) / 60)))], { volume: 0.2 });
  if (selected === null) return select(i);
  if (selected === i) return select(null);
  connect(selected, i);
}

function connect(a, b) {
  const id = key(a, b);
  if (mode === "own") {
    keep();
    if (!drawn.delete(id)) drawn.add(id);
    select(b);
    return paintLines(id);
  }
  if (drawn.has(id)) return select(b);
  if (!wanted.has(id)) {
    say("nope");
    return select(b);
  }
  drawn.add(id);
  select(b);
  paintLines(id);
  const left = wanted.size - drawn.size;
  if (left > 1) say("left", { n: left });
  else if (left === 1) say("last");
  else complete();
}

/** A new star where the own sky was empty. It joins the chosen star, if there is one. */
function addStar({ x, y }) {
  if (points.length >= 150) return say("full");
  const from = selected;
  keep();
  points = [...points, { x, y, size: random(5.5, 8) }];
  paintStars();
  selected = from;
  touch(points.length - 1);
  if (from !== null) steps.pop(); // star and line count as one step
}

function complete() {
  const figure = data.find((item) => item.id === mode);
  select(null);
  say("done");
  finished.add(mode);
  memory.set("figures", [...finished]);
  markTabs();
  sky.classList.add("complete");
  [0, 2, 4, 7, 9].forEach((step, i) => audio.pluck(pentatonic[step], { volume: 0.2, when: 0.15 + i * 0.17 }));
  $("#tale h2").textContent = figure.name;
  $("#tale p").textContent = figure.tale;
  $("#tale").hidden = false;
  $("#tale").scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// Tapping works, and so does drawing a line from star to star.
const aim = $("#aim");
const place = (event) => new DOMPoint(event.clientX, event.clientY).matrixTransform(sky.getScreenCTM().inverse());
function nearest(event) {
  const p = place(event);
  let best = null, distance = 46;
  points.forEach((q, i) => {
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d < distance) { best = i; distance = d; }
  });
  return best;
}
sky.addEventListener("pointerdown", (event) => {
  const i = nearest(event);
  if (i === null && mode !== "own") return select(null);
  sky.setPointerCapture(event.pointerId);
  if (i === null) {
    dragging = { empty: place(event), moved: false };
    return;
  }
  dragging = { from: i, moved: false };
});
sky.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  const p = place(event), q = dragging.empty ?? points[dragging.from];
  if (Math.hypot(p.x - q.x, p.y - q.y) > 30) dragging.moved = true;
  if (!dragging.moved || dragging.empty) return;
  for (const [name, value] of [["x1", q.x], ["y1", q.y], ["x2", p.x], ["y2", p.y]]) aim.setAttribute(name, value);
  aim.classList.add("on");
  const over = nearest(event);
  if (over !== null && over !== dragging.from) {
    selected = dragging.from;
    touch(over);
    dragging = selected === null ? null : { from: over, moved: true };
    if (!dragging) aim.classList.remove("on");
  }
});
function release() {
  aim.classList.remove("on");
  if (dragging?.empty && !dragging.moved) addStar(dragging.empty);
  else if (dragging && !dragging.moved) touch(dragging.from);
  else if (dragging) select(null);
  dragging = null;
}
sky.addEventListener("pointerup", release);
sky.addEventListener("pointercancel", () => { dragging = null; aim.classList.remove("on"); });

for (const tab of $$("[data-figure]")) tab.addEventListener("click", () => open(tab.dataset.figure));
$("#next").addEventListener("click", () => {
  const ids = [...data.map((item) => item.id), "own"];
  const start = ids.indexOf(mode);
  const order = [...ids.slice(start + 1), ...ids.slice(0, start)];
  open(order.find((id) => !finished.has(id)) ?? order[0]);
});
$("#undo").addEventListener("click", () => {
  ({ points, drawn, selected } = steps.pop());
  $("#undo").disabled = !steps.length;
  paintStars();
  paintLines();
  select(selected);
});
for (const pot of $$("[data-ink]")) pot.addEventListener("click", () => dye(pot.dataset.ink));
$("#clear").addEventListener("click", () => {
  keep();
  points = ownStars();
  drawn = new Set();
  selected = null;
  paintStars();
  paintLines();
});
$("#own").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!drawn.size) return say("need");
  const name = $("#title").value.trim() || text("unnamed");
  const used = [...new Set([...drawn].flatMap((id) => id.split("-").map(Number)))].map((i) => points[i]);
  memory.set("constellation", {
    name,
    ink,
    lines: [...drawn].map((id) => id.split("-").map(Number)),
    stars: into({ x: 0, y: 0, width: 1000, height: 600 }, used, points).map((p) => [p.x / 1000, p.y / 600]), // for the village sky
    sky: points.map((p) => [p.x, p.y, p.size]),
  });
  say("saved", { name });
  [4, 6, 9].forEach((step, i) => audio.pluck(pentatonic[step], { volume: 0.2, when: i * 0.2 }));
});

open(data.find((item) => !finished.has(item.id))?.id ?? "own");
