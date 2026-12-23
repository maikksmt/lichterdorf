import { $, $$, memory, say, text, fit, at, random } from "./core.js";
import { audio } from "./audio.js";

// Cookie cutters, drawn on a 600 x 600 board.
const cutters = {
  star: "M300 62Q322 62 334 90L372 176Q378 190 394 192L490 202Q544 210 506 250L436 316Q424 328 427 344L446 440Q454 494 406 470L318 420Q300 411 282 420L194 470Q146 494 154 440L173 344Q176 328 164 316L94 250Q56 210 110 202L206 192Q222 190 228 176L266 90Q278 62 300 62Z",
  heart: "M300 520Q276 512 170 404 66 300 92 200 116 104 206 104 268 106 300 170 332 106 394 104 484 104 508 200 534 300 430 404 324 512 300 520Z",
  moon: "M372 78Q424 84 404 110 310 176 320 306 330 426 432 478 462 500 420 514 250 548 154 414 84 296 150 176 230 66 372 78Z",
  tree: "M300 58Q318 58 330 84L396 186Q408 210 380 212L450 306Q466 332 436 334L512 432Q528 464 490 466L346 466 346 520Q346 540 326 540L274 540Q254 540 254 520L254 466 110 466Q72 464 88 432L164 334Q134 332 150 306L220 212Q192 210 204 186L270 84Q282 58 300 58Z",
  man: "M300 60Q372 62 374 132 374 170 350 196 366 212 392 212L476 206Q516 210 516 246 514 284 476 286L388 292Q376 330 388 366L436 474Q448 520 406 534 370 542 350 504L300 412 250 504Q230 542 194 534 152 520 164 474L212 366Q224 330 212 292L124 286Q86 284 84 246 84 210 124 206L208 212Q234 212 250 196 226 170 226 132 228 62 300 60Z",
  house: "M284 74Q300 60 316 74L380 132 380 104Q380 90 394 90L426 90Q440 90 440 104L440 186 520 258Q540 284 508 288L472 288 472 500Q472 526 446 526L154 526Q128 526 128 500L128 288 92 288Q60 284 80 258Z",
};
const paths = Object.fromEntries(Object.entries(cutters).map(([key, d]) => [key, new Path2D(d)]));
const party = ["#c93f4c", "#f3c846", "#5f9e6e", "#6fb3cf", "#f2a7b5", "#fffaf2"];
const SIZE = 600;
const DENSITY = 2;

let shape = "star", colour = "#fffaf2", tip = "line";
let actions = [];
let current = null;

const layer = document.createElement("canvas");
layer.width = layer.height = SIZE * DENSITY;
const icing = layer.getContext("2d");

const darker = (hex, amount) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * amount)).join()})`;
};

/** Icing stays a little inside the edge of the cookie. */
function inset(pen) {
  pen.translate(300, 300);
  pen.scale(0.9, 0.9);
  pen.translate(-300, -300);
}

function trace(pen, points) {
  pen.beginPath();
  pen.moveTo(points[0].x, points[0].y);
  if (points.length === 1) pen.lineTo(points[0].x + 0.1, points[0].y);
  for (let i = 1; i < points.length - 1; i++) {
    const next = points[i + 1];
    pen.quadraticCurveTo(points[i].x, points[i].y, (points[i].x + next.x) / 2, (points[i].y + next.y) / 2);
  }
  const end = points[points.length - 1];
  pen.lineTo(end.x, end.y);
}

function paint(pen, action) {
  pen.save();
  pen.lineCap = pen.lineJoin = "round";
  if (action.kind === "glaze") {
    inset(pen);
    pen.fillStyle = darker(action.colour, 0.82);
    pen.fill(paths[shape]);
    pen.clip(paths[shape]);
    pen.translate(-3, -5);
    pen.fillStyle = action.colour;
    pen.fill(paths[shape]);
  } else {
    pen.clip(paths[shape]);
    if (action.kind === "line") {
      const w = action.width;
      for (const [dx, dy, width, style] of [
        [1, w * 0.17, w, darker(action.colour, 0.76)],
        [0, 0, w, action.colour],
        [-w * 0.14, -w * 0.2, w * 0.2, "rgba(255,255,255,.55)"],
      ]) {
        pen.save();
        pen.translate(dx, dy);
        pen.lineWidth = width;
        pen.strokeStyle = style;
        trace(pen, action.points);
        pen.stroke();
        pen.restore();
      }
    }
    for (const item of action.items ?? []) {
      pen.save();
      pen.translate(item.x, item.y);
      if (action.kind === "sprinkle") {
        pen.rotate(item.turn);
        pen.lineWidth = 7;
        pen.strokeStyle = darker(item.colour, 0.72);
        pen.beginPath(); pen.moveTo(-8, 2); pen.lineTo(8, 2); pen.stroke();
        pen.strokeStyle = item.colour;
        pen.beginPath(); pen.moveTo(-8, 0); pen.lineTo(8, 0); pen.stroke();
      } else {
        pen.fillStyle = darker(action.colour, 0.68);
        pen.beginPath(); pen.arc(1, 3, 10, 0, 7); pen.fill();
        pen.fillStyle = action.colour;
        pen.beginPath(); pen.arc(0, 0, 10, 0, 7); pen.fill();
        pen.fillStyle = "rgba(255,255,255,.85)";
        pen.beginPath(); pen.arc(-3, -4, 3, 0, 7); pen.fill();
      }
      pen.restore();
    }
  }
  pen.restore();
}

function dough(pen) {
  pen.save();
  pen.save();
  pen.translate(5, 13);
  pen.fillStyle = "rgba(75,40,30,.32)";
  pen.fill(paths[shape]);
  pen.restore();
  pen.fillStyle = "#b8763d";
  pen.fill(paths[shape]);
  pen.clip(paths[shape]);
  pen.translate(300, 296);
  pen.scale(0.965, 0.965);
  pen.translate(-300, -300);
  pen.fillStyle = "#dfa662";
  pen.fill(paths[shape]);
  pen.fillStyle = "#c98d4b";
  for (let i = 0; i < 46; i++) { // the same crumbs every time
    pen.beginPath();
    pen.arc(60 + ((i * 197) % 480), 60 + ((i * 313) % 480), 1.8 + (i % 3), 0, 7);
    pen.fill();
  }
  pen.restore();
}

function cookie(pen) {
  dough(pen);
  pen.drawImage(layer, 0, 0, SIZE, SIZE);
  if (current) paint(pen, current);
}

function rebuild() {
  icing.setTransform(1, 0, 0, 1, 0, 0);
  icing.clearRect(0, 0, layer.width, layer.height);
  icing.scale(DENSITY, DENSITY);
  for (const action of actions) paint(icing, action);
}

rebuild();

const canvas = $("#cookie");
let scale = 1, pen;
fit(canvas, (width, height, context) => {
  scale = width / SIZE;
  pen = context;
  draw();
});
function draw() {
  pen.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  pen.save();
  pen.scale(scale, scale);
  cookie(pen);
  pen.restore();
  $("#undo").disabled = !actions.length;
}

function begin(point) {
  if (tip === "line" || tip === "fine") current = { kind: "line", colour, width: tip === "line" ? 27 : 11, points: [point] };
  else current = { kind: tip, colour, items: [], last: null };
  extend(point);
}
function extend(point) {
  if (current.kind === "line") {
    const last = current.points[current.points.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) > 3) current.points.push(point);
  } else {
    const gap = current.kind === "pearl" ? 25 : 20;
    if (current.last && Math.hypot(point.x - current.last.x, point.y - current.last.y) < gap) return;
    current.last = point;
    if (current.kind === "pearl") current.items.push(point);
    else {
      for (let i = 0; i < 3; i++) {
        current.items.push({
          x: point.x + random(-24, 24),
          y: point.y + random(-24, 24),
          turn: random(0, 3.14),
          colour: party[Math.floor(random(0, party.length))],
        });
      }
    }
    audio.effect("tap");
  }
}
function commit(action) {
  actions.push(action);
  paint(icing, action);
  current = null;
  draw();
}

const where = (event) => {
  const point = at(event, canvas);
  return { x: point.x / scale, y: point.y / scale };
};
canvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  canvas.setPointerCapture(event.pointerId);
  begin(where(event));
  draw();
});
canvas.addEventListener("pointermove", (event) => {
  if (!current) return;
  for (const move of event.getCoalescedEvents?.() ?? [event]) extend(where(move));
  draw();
});
for (const type of ["pointerup", "pointercancel"]) {
  canvas.addEventListener(type, () => current && commit(current));
}

function choose(group, attribute, value) {
  for (const button of $$(`${group} [data-${attribute}]`)) {
    button.setAttribute("aria-pressed", String(button.dataset[attribute] === value));
  }
}
for (const button of $$("[data-shape]")) {
  button.innerHTML = `<svg viewBox="40 40 520 520" aria-hidden="true"><path d="${cutters[button.dataset.shape]}"/></svg>`;
  button.addEventListener("click", () => {
    shape = button.dataset.shape;
    choose("#shapes", "shape", shape);
    rebuild(); // the icing follows the new outline
    draw();
  });
}
for (const button of $$("[data-colour]")) {
  button.style.setProperty("--dot", button.dataset.colour);
  button.addEventListener("click", () => {
    colour = button.dataset.colour;
    choose("#colours", "colour", colour);
  });
}
for (const button of $$("[data-tip]")) {
  button.addEventListener("click", () => {
    tip = button.dataset.tip;
    choose("#tips", "tip", tip);
  });
}
choose("#shapes", "shape", shape);
choose("#colours", "colour", colour);
choose("#tips", "tip", tip);

$("#glaze").addEventListener("click", () => {
  commit({ kind: "glaze", colour });
  audio.effect("step");
});
$("#undo").addEventListener("click", () => {
  actions.pop();
  rebuild();
  draw();
});

function picture(size, background) {
  const image = document.createElement("canvas");
  image.width = image.height = size;
  const brush = image.getContext("2d");
  if (background) {
    brush.fillStyle = background;
    brush.fillRect(0, 0, size, size);
  }
  brush.scale(size / SIZE, size / SIZE);
  cookie(brush);
  return image;
}

const ROOM_ON_TRAY = 12;
function showTray() {
  const tray = $("#tray");
  tray.replaceChildren();
  const cookies = memory.get("tray", []);
  cookies.forEach((source, i) => {
    const item = document.createElement("li");
    const image = new Image(150, 150);
    image.src = source;
    image.alt = text("cookie", { n: i + 1 });
    item.append(image);
    tray.append(item);
  });
  if (!cookies.length) {
    const item = document.createElement("li");
    item.className = "none";
    item.textContent = text("empty");
    tray.append(item);
  }
}
showTray();

$("#keep").addEventListener("click", () => {
  const cookies = memory.get("tray", []);
  cookies.push(picture(240).toDataURL("image/webp", 0.85));
  const crowded = cookies.length > ROOM_ON_TRAY;
  if (crowded) cookies.shift();
  memory.set("tray", cookies);
  showTray();
  say(crowded ? "full" : "tray");
  audio.effect("snap");
  actions = [];
  rebuild();
  draw();
});

$("#save").addEventListener("click", () => {
  picture(1000, "#d7e8dc").toBlob((blob) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "lichterdorf.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  });
});
