import { $, $$, memory, say, fit, at, clamp } from "./core.js";
import { audio } from "./audio.js";

const GRID = { 12: [4, 3], 24: [6, 4], 48: [8, 6], 108: [12, 9] };
const saved = memory.get("puzzle", {});
let id = saved.id ?? "fuchs";
let count = GRID[saved.count] ? saved.count : 24;
let seed = saved.seed ?? 1;

const canvas = $("#table");
let width = 0, height = 0, pen;
let board = { x: 0, y: 0, w: 400, h: 300 };
let columns = 6, rows = 4;
let pieces = []; // drawn in this order, the last one lies on top
let picture = null;
let held = null;
let glow = 0;

/** Small repeatable random numbers, so a saved puzzle keeps its cut. */
function dice(start) {
  let state = start;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** One side of a piece. `knob` is 0 (straight), 1 or -1 (to which side it bulges). */
function side(path, x0, y0, x1, y1, knob) {
  if (!knob) return path.lineTo(x1, y1);
  const dx = x1 - x0, dy = y1 - y0;
  const p = (along, across) => [x0 + dx * along - dy * across * knob, y0 + dy * along + dx * across * knob];
  path.lineTo(...p(0.37, 0));
  path.bezierCurveTo(...p(0.43, 0.01), ...p(0.43, 0.06), ...p(0.4, 0.1));
  path.bezierCurveTo(...p(0.34, 0.25), ...p(0.66, 0.25), ...p(0.6, 0.1));
  path.bezierCurveTo(...p(0.57, 0.06), ...p(0.57, 0.01), ...p(0.63, 0));
  path.lineTo(x1, y1);
}

function outline(piece, w, h) {
  const path = new Path2D();
  path.moveTo(0, 0);
  side(path, 0, 0, w, 0, piece.top);
  side(path, w, 0, w, h, piece.right);
  side(path, w, h, 0, h, -piece.bottom);
  side(path, 0, h, 0, 0, -piece.left);
  path.closePath();
  return path;
}

function cut(placed = []) {
  [columns, rows] = GRID[count];
  const roll = dice(seed);
  const across = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: columns }, () => (r && r < rows ? (roll() < 0.5 ? 1 : -1) : 0)));
  const down = Array.from({ length: rows }, () => Array.from({ length: columns + 1 }, (_, c) => (c && c < columns ? (roll() < 0.5 ? 1 : -1) : 0)));
  pieces = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const index = r * columns + c;
      pieces.push({
        index, c, r,
        top: across[r][c], bottom: across[r + 1][c], left: down[r][c], right: down[r][c + 1],
        x: 0, y: 0, home: placed.includes(index), order: roll(),
      });
    }
  }
  glow = 0;
  print();
  scatter();
  tell(true);
}

function arrange() {
  const wide = width / height > 1.15;
  if (wide) {
    const w = Math.min(width * 0.5, (height - 32) * (4 / 3));
    board = { w, h: w * 0.75, x: (width - w) / 2, y: (height - w * 0.75) / 2, wide };
  } else {
    const w = Math.min(width - 20, height * 0.62);
    board = { w, h: w * 0.75, x: (width - w) / 2, y: 10, wide };
  }
}

const size = () => ({ w: board.w / columns, h: board.h / rows });

/** Prints the picture onto every piece at the current size. */
function print() {
  if (!picture || !pen || !pieces.length) return;
  const { w, h } = size();
  const ratio = Math.min(2, devicePixelRatio || 1);
  const margin = Math.ceil(Math.max(w, h) * 0.26);
  for (const piece of pieces) {
    piece.path = outline(piece, w, h);
    const image = document.createElement("canvas");
    image.width = Math.ceil((w + margin * 2) * ratio);
    image.height = Math.ceil((h + margin * 2) * ratio);
    const brush = image.getContext("2d");
    brush.scale(ratio, ratio);
    brush.translate(margin, margin);
    brush.save();
    brush.clip(piece.path);
    brush.drawImage(picture, -piece.c * w, -piece.r * h, board.w, board.h);
    brush.lineWidth = 3;
    brush.translate(1, 1.2);
    brush.strokeStyle = "rgba(255,255,255,.42)";
    brush.stroke(piece.path);
    brush.restore();
    brush.lineWidth = 1;
    brush.strokeStyle = "rgba(40,25,70,.55)";
    brush.stroke(piece.path);
    piece.image = image;
    piece.margin = margin;
  }
}

/** Lays all loose pieces out next to the board. */
function scatter() {
  const { w, h } = size();
  for (const piece of pieces) {
    if (piece.home) {
      piece.x = board.x + piece.c * w;
      piece.y = board.y + piece.r * h;
    }
  }
  const loose = pieces.filter((piece) => !piece.home).sort((a, b) => a.order - b.order);
  const areas = board.wide
    ? [{ x: 14, y: 14, w: board.x - 34, h: height - 28 }, { x: board.x + board.w + 20, y: 14, w: width - board.x - board.w - 34, h: height - 28 }]
    : [{ x: 10, y: board.y + board.h + 22, w: width - 20, h: height - board.y - board.h - 34 }];
  areas.forEach((area, k) => {
    const mine = loose.filter((_, i) => i % areas.length === k);
    if (!mine.length) return;
    const perRow = Math.max(1, Math.min(mine.length, Math.round(Math.sqrt((mine.length * area.w * h) / (area.h * w)))));
    const lines = Math.ceil(mine.length / perRow);
    const stepX = perRow > 1 ? Math.min(w * 1.45, (area.w - w) / (perRow - 1)) : 0;
    const stepY = lines > 1 ? Math.min(h * 1.45, (area.h - h) / (lines - 1)) : 0;
    const x0 = area.x + (area.w - w - stepX * (perRow - 1)) / 2;
    const y0 = area.y + (board.wide ? (area.h - h - stepY * (lines - 1)) / 2 : 0);
    mine.forEach((piece, i) => {
      piece.x = x0 + (i % perRow) * stepX + (piece.order - 0.5) * w * 0.12;
      piece.y = y0 + Math.floor(i / perRow) * stepY + (((piece.order * 7) % 1) - 0.5) * h * 0.12;
    });
  });
  pieces.sort((a, b) => b.home - a.home);
  draw();
}

function draw() {
  if (!pen) return;
  pen.clearRect(0, 0, width, height);
  pen.fillStyle = "#463968";
  pen.fillRect(board.x - 6, board.y - 6, board.w + 12, board.h + 12);
  pen.fillStyle = "#6f5f98";
  pen.fillRect(board.x, board.y, board.w, board.h);
  if (!picture) return;
  pen.globalAlpha = 0.13;
  pen.drawImage(picture, board.x, board.y, board.w, board.h);
  pen.globalAlpha = 1;
  for (const piece of pieces) {
    if (!piece.image) continue;
    const { w, h } = size();
    pen.save();
    pen.translate(piece.x, piece.y);
    if (!piece.home) {
      pen.save();
      pen.translate(piece === held?.piece ? 5 : 2, piece === held?.piece ? 9 : 3);
      pen.fillStyle = "rgba(35,20,60,.4)";
      pen.fill(piece.path);
      pen.restore();
    }
    pen.drawImage(piece.image, -piece.margin, -piece.margin, w + piece.margin * 2, h + piece.margin * 2);
    pen.restore();
  }
  if (glow > 0) {
    pen.globalAlpha = glow;
    pen.drawImage(picture, board.x, board.y, board.w, board.h);
    pen.globalAlpha = 1;
  }
}

function tell(first) {
  const left = pieces.filter((piece) => !piece.home).length;
  if (!left) say("done");
  else if (left === 1) say("last");
  else if (first && left === pieces.length) say("start");
  else say("left", { n: left });
  return left;
}
const store = () =>
  memory.set("puzzle", { id, count, seed, placed: pieces.filter((piece) => piece.home).map((piece) => piece.index) });

function finish() {
  // B major, like the guitar in the background.
  [71, 75, 78, 83].forEach((note, i) => audio.pluck(note, { volume: 0.22, when: i * 0.16 }));
  const start = performance.now();
  const melt = (now) => { // the seams fade away
    glow = clamp((now - start) / 1500, 0, 1);
    draw();
    if (glow < 1) requestAnimationFrame(melt);
  };
  requestAnimationFrame(melt);
}

// ---- hands ----------------------------------------------------------------
function pick(point) {
  const { w, h } = size();
  for (let i = pieces.length - 1; i >= 0; i--) {
    const piece = pieces[i];
    if (piece.home || !piece.path) continue;
    const x = point.x - piece.x, y = point.y - piece.y;
    // Fingers are bigger than small pieces, so the whole rectangle counts too.
    if ((x > 0 && y > 0 && x < w && y < h) || pen.isPointInPath(piece.path, x * devicePixelRatio, y * devicePixelRatio)) return piece;
  }
  return null;
}
canvas.addEventListener("pointerdown", (event) => {
  if (event.button || held) return;
  const point = at(event, canvas);
  const piece = pick(point);
  if (!piece) return;
  canvas.setPointerCapture(event.pointerId);
  held = { piece, dx: point.x - piece.x, dy: point.y - piece.y };
  pieces.splice(pieces.indexOf(piece), 1);
  pieces.push(piece);
  draw();
});
// Touching a piece must not scroll the page, touching the felt may.
canvas.addEventListener("touchstart", (event) => {
  if (pick(at(event.touches[0], canvas))) event.preventDefault();
}, { passive: false });
canvas.addEventListener("pointermove", (event) => {
  const point = at(event, canvas);
  if (!held) {
    canvas.style.cursor = pick(point) ? "grab" : "default";
    return;
  }
  const { w, h } = size();
  held.piece.x = clamp(point.x - held.dx, -w / 3, width - w * 0.66);
  held.piece.y = clamp(point.y - held.dy, -h / 3, height - h * 0.66);
  draw();
});
function drop() {
  if (!held) return;
  const { piece } = held;
  held = null;
  const { w, h } = size();
  const x = board.x + piece.c * w, y = board.y + piece.r * h;
  const reach = Math.max(16, Math.min(w, h) * 0.32);
  if (Math.hypot(piece.x - x, piece.y - y) < reach) {
    Object.assign(piece, { x, y, home: true });
    pieces.splice(pieces.indexOf(piece), 1);
    pieces.unshift(piece);
    audio.effect("snap");
    store();
    if (!tell()) finish();
  }
  draw();
}
canvas.addEventListener("pointerup", drop);
canvas.addEventListener("pointercancel", drop);

// ---- choosing -------------------------------------------------------------
function mark() {
  for (const button of $$("[data-id]")) button.setAttribute("aria-pressed", String(button.dataset.id === id));
  for (const button of $$("[data-count]")) button.setAttribute("aria-pressed", String(+button.dataset.count === count));
}
async function show(placed) {
  mark();
  const image = new Image();
  image.src = $(`[data-id="${id}"]`).dataset.picture;
  await image.decode();
  // Vector pictures are slow to draw a hundred times, so paint them once.
  picture = document.createElement("canvas");
  picture.width = 1600;
  picture.height = 1200;
  picture.getContext("2d").drawImage(image, 0, 0, 1600, 1200);
  cut(placed);
}
function fresh() {
  seed = Math.floor(Math.random() * 1e9);
  show([]).then(store);
}
for (const button of $$("[data-id]")) button.addEventListener("click", () => { id = button.dataset.id; fresh(); });
for (const button of $$("[data-count]")) button.addEventListener("click", () => { count = +button.dataset.count; fresh(); });
$("#tidy").addEventListener("click", scatter);

fit(canvas, (w, h, context) => {
  pen = context;
  width = w;
  height = h;
  arrange();
  print();
  if (pieces.length) scatter();
});
const complete = saved.placed?.length === count;
if (complete) seed = Math.floor(Math.random() * 1e9);
show(complete ? [] : saved.placed ?? []);
