import { $, $$, memory, text, random, calm, loop, fit } from "./core.js";
import { audio } from "./audio.js";

const SVG = "http://www.w3.org/2000/svg";
const make = (name, attributes, parent) => {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent?.append(node);
  return node;
};

// ---- lights ---------------------------------------------------------------
const houses = [...new Set($$("a[data-house]").map((a) => a.dataset.house))];

function light() {
  const visited = new Set(memory.get("visited", []));
  for (const link of $$("a[data-house]")) link.classList.toggle("lit", visited.has(link.dataset.house));
  const n = houses.filter((house) => visited.has(house)).length;
  document.body.classList.toggle("festive", n === houses.length);
  $("#status").textContent =
    n === 0 ? text("none") : n === houses.length ? text("all") : text("some", { n, all: houses.length });
}
light();
addEventListener("pageshow", light); // also after the back button

$("#reset").addEventListener("click", () => {
  if (!confirm(text("reset"))) return;
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("lichterdorf:")) localStorage.removeItem(key);
    }
  } catch { /* nothing was stored */ }
  location.reload();
});

// ---- walking along the street (upright phones and tablets) -------------------
// Folding toolbars change the window's height while somebody scrolls down. On
// touchscreens the picture keeps the height it had until the width changes.
const ruler = document.createElement("i");
ruler.style.cssText = "position:absolute;visibility:hidden;height:100svh";
let measured = 0;
function hold() {
  if (innerWidth === measured) return false;
  measured = innerWidth;
  if (matchMedia("(pointer: coarse)").matches) {
    document.body.append(ruler);
    document.body.style.setProperty("--screen", `${ruler.offsetHeight}px`);
    ruler.remove();
  }
  return true;
}
hold();

const street = $(".street");
const stops = $$(".stops button");
const walk = (n, smooth = true) =>
  street.scrollTo({ left: n * street.clientWidth, behavior: smooth && !calm.matches ? "smooth" : "instant" });
let here = -1;
let place = Number(memory.get("street", 0)) || 0; // in window widths
function arrived() {
  if (street.scrollWidth <= street.clientWidth + 1) return;
  place = street.scrollLeft / street.clientWidth;
  const n = Math.round(place);
  if (n === here) return;
  here = n;
  $(".scene").classList.toggle("walking", n > 0);
  stops.forEach((stop, i) => (i === n ? stop.setAttribute("aria-current", "true") : stop.removeAttribute("aria-current")));
}
walk(place, false);
addEventListener("pagehide", () => memory.set("street", place));
arrived();
street.addEventListener("scroll", arrived, { passive: true });
addEventListener("resize", () => {
  if (!hold()) return;
  walk(place, false);
  here = -1;
  arrived();
});
stops.forEach((stop, i) => stop.addEventListener("click", () => walk(i)));

// ---- the lights on the hill -------------------------------------------------
// Every star on GitHub is one farmhouse, already part of the page. With the
// light service, visitors without an account can add theirs.
const hill = $("#hill-lights");

/** Goes to a farmhouse and draws rings around it (or around several). */
function ring(farmhouses) {
  scrollTo({ top: 0, behavior: calm.matches ? "instant" : "smooth" });
  const first = farmhouses[0].getBoundingClientRect();
  walk(Math.floor((first.x + first.width / 2 - $(".panorama").getBoundingClientRect().x) / street.clientWidth));
  setTimeout(() => farmhouses.forEach(pulse), 700);
}
function pulse(farmhouse) {
  const [x, y] = farmhouse.getAttribute("transform").match(/-?[\d.]+/g);
  const circle = make("circle", { cx: x, cy: y - 6, r: 4, class: "ring" }, hill);
  circle.addEventListener("animationend", () => circle.remove());
}
const count = $("#count");
for (const button of [$("#showhill"), count]) {
  button.addEventListener("click", () => ring([...$$("use", hill), ...$$("#own.lit")]));
}

const { service, stars: starCount } = $(".hillside").dataset;
if (service) {
  const WEEK = 7 * 24 * 60 * 60 * 1000;
  const plots = JSON.parse($("#plots").textContent);
  const burning = $("#burning");
  const offer = $("#lightup");
  const stars = Number(starCount);
  let drawn = null;

  // One farmhouse stays dark until the visitor lights it. It pulses softly, and
  // for a few seconds a small label says what it is for.
  const own = $("#own");
  const invite = $("#invite");
  function place() {
    const house = $(".dark", own).getBoundingClientRect();
    const frame = $(".panorama").getBoundingClientRect();
    invite.style.left = `${house.x + house.width / 2 - frame.x}px`;
    invite.style.top = `${house.y - frame.y - 8}px`;
  }
  addEventListener("resize", place);
  setTimeout(() => {
    invite.classList.add("shown");
    setTimeout(() => invite.classList.remove("shown"), 12_000);
  }, 2500);

  const mine = () => Date.now() - memory.get("light", 0) < WEEK;

  function draw({ lights, today }) {
    const total = stars + lights;
    const known = drawn;
    const lit = mine() && lights > 0;
    drawn = Math.min(total - lit, plots.length);
    own.classList.remove("hidden");
    own.classList.toggle("lit", lit);
    invite.hidden = mine();
    if (!lit) place();
    const houses = $$("use", hill);
    houses.slice(drawn).forEach((house) => house.remove());
    for (const { x, y, s } of plots.slice(houses.length, drawn)) {
      const house = make("use", { href: "#farmhouse", x: -20, y: -26, width: 40, height: 26 }, hill);
      house.setAttribute("transform", `translate(${x} ${y}) scale(${s})`);
      if (known !== null) pulse(house); // somebody has just lit it
    }
    $("#showhill").parentElement.hidden = count.hidden = !total;
    $("b", count).textContent = total;
    $(".word", count).textContent = text(total === 1 ? "light" : "lights");
    burning.textContent = [
      total === 0 ? text("burning_none") : total === 1 ? text("burning_one") : text("burning", { n: total }),
      today === 0 || total < 2 ? "" : today === 1 ? text("today_one") : text("today", { n: today }),
      mine() && lights ? text("mine") : "",
    ].filter(Boolean).join(" ");
    offer.hidden = mine();
  }

  async function look() {
    if (document.hidden) return;
    try {
      const response = await fetch(`${service}/lights`);
      if (response.ok) draw(await response.json());
    } catch { /* without the service the stars still shine */ }
  }

  let busy = false;
  /** Lights the visitor's farmhouse. Says how it went. */
  async function light() {
    if (busy || mine()) return null;
    busy = true;
    try {
      const response = await fetch(`${service}/lights`, { method: "POST" });
      if (response.status === 429) return "enough";
      if (!response.ok) return "blown";
      memory.set("light", Date.now());
      draw(await response.json());
      return "lit";
    } catch {
      return "blown";
    } finally {
      busy = false;
    }
  }
  $("button", offer).addEventListener("click", async () => {
    const result = await light();
    if (result === "lit") ring([own]);
    else if (result) burning.textContent = text(result);
  });
  const onHill = async () => {
    const result = await light();
    if (result === "lit") pulse(own);
    if (result) speak(result);
  };
  own.addEventListener("click", onHill);
  invite.addEventListener("click", onHill);

  look();
  setInterval(look, 90_000);
  document.addEventListener("visibilitychange", look);
}

// ---- sky ------------------------------------------------------------------
const stars = $("#stars");
const side = Math.max(0, (innerWidth / $("#scene").clientWidth - 1) * 800); // sky beside the picture
for (let i = 0; i < 230 * (1 + side / 800); i++) {
  const y = -680 + Math.random() * 980;
  const star = make("circle", {
    cx: random(-side, 1600 + side).toFixed(0),
    cy: y.toFixed(0),
    r: random(0.8, 2.3).toFixed(1),
    opacity: Math.max(0.15, 0.95 - (y + 680) / 1200).toFixed(2),
  }, stars);
  if (i % 5 === 0) {
    star.classList.add("twinkle");
    star.style.animationDelay = `${random(-6, 0).toFixed(1)}s`;
  }
}

const own = memory.get("constellation");
if (own?.stars?.length) {
  const sky = $("#mysky");
  const point = (i) => ({ x: own.stars[i][0] * 260, y: own.stars[i][1] * 156 });
  if (own.ink) sky.style.setProperty("--thread", own.ink);
  for (const [a, b] of own.lines) {
    const p = point(a), q = point(b);
    make("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y }, sky);
  }
  for (const i of new Set(own.lines.flat())) {
    const p = point(i);
    make("circle", { cx: p.x, cy: p.y, r: 3.4 }, sky);
  }
  const used = [...new Set(own.lines.flat())].map(point);
  const label = make("text", {
    x: used.reduce((sum, p) => sum + p.x, 0) / used.length,
    y: Math.max(...used.map((p) => p.y)) + 30,
    "text-anchor": "middle",
  }, sky);
  label.textContent = own.name;
}

function shootingStar() {
  if (!document.hidden && !calm.matches) {
    const x = random(200, 1300), y = random(-60, 120);
    const line = make("path", { d: `M${x} ${y}l-150 70`, class: "shooting" }, stars);
    line.addEventListener("animationend", () => line.remove());
  }
  setTimeout(shootingStar, random(14000, 40000));
}
setTimeout(shootingStar, 6000);

// ---- snow -----------------------------------------------------------------
const canvas = $("#flakes");
let width = 0, height = 0, flakes = [], pen;
fit(canvas, (w, h, context) => {
  pen = context;
  width = w;
  height = h;
  const count = Math.min(220, Math.round((w * h) / 6500));
  flakes = Array.from({ length: count }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    size: random(0.8, 3),
    phase: random(0, 6.3),
  }));
  drawSnow(0, 0);
});
function drawSnow(time, delta) {
  pen.clearRect(0, 0, width, height);
  pen.fillStyle = "#fff";
  for (const flake of flakes) {
    flake.y += flake.size * 15 * delta;
    flake.x += (Math.sin(time * 0.6 + flake.phase) * 9 - 5) * delta;
    if (flake.y > height + 4) { flake.y = -4; flake.x = Math.random() * width; }
    if (flake.x < -4) flake.x = width + 4;
    pen.globalAlpha = 0.35 + flake.size * 0.18;
    pen.beginPath();
    pen.arc(flake.x, flake.y, flake.size, 0, 7);
    pen.fill();
  }
}
if (!calm.matches) loop(drawSnow, 30); // slow flakes need no more

// ---- who is about ---------------------------------------------------------
const bubble = $("#bubble");
let hide;
function speak(key) {
  bubble.textContent = text(key);
  bubble.hidden = false;
  clearTimeout(hide);
  hide = setTimeout(() => (bubble.hidden = true), 6500);
}
let line = Math.floor(random(0, 5));
const snowman = $("#snowman");
const greet = () => {
  line = (line % 5) + 1;
  speak(`snow${line}`);
  audio.effect("step");
  snowman.classList.remove("hop");
  void snowman.getBoundingClientRect();
  snowman.classList.add("hop");
};
snowman.addEventListener("click", greet);
snowman.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    greet();
  }
});

const fox = $("#fox");
/** Trots past from left to right, starting just outside the part that can be seen. */
function foxWalk() {
  const start = inView()[0] - 90;
  fox.classList.add("out");
  const trot = fox.getAnimations()[0], { duration } = trot.effect.getTiming();
  const way = [[-700, 0], [-100, 0.25], [480, 0.36], [480, 0.41], [1720, 0.79], [2300, 1]]; // as in the keyframes
  const next = way.findIndex(([x]) => x > start);
  if (next > 0) {
    const [[ax, at], [bx, bt]] = [way[next - 1], way[next]];
    trot.currentTime = duration * (at + ((bt - at) * (start - ax)) / (bx - ax));
  }
  return trot.finished.then(() => fox.classList.remove("out"));
}
fox.addEventListener("click", () => speak("fox"));

// ---- the elk and the children ------------------------------------------------
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const upright = () => matchMedia("(max-width:820px) and (orientation:portrait)").matches;
/** Restarts a short CSS animation that belongs to a class. */
function once(node, name) {
  node.classList.remove(name);
  void node.getBoundingClientRect();
  node.classList.add(name);
  const done = (event) => {
    if (event.animationName !== name) return;
    node.classList.remove(name);
    node.removeEventListener("animationend", done);
  };
  node.addEventListener("animationend", done);
}
/** Moves a figure along points at an even pace and leaves it at the last one. */
async function stroll(node, points, speed, size) {
  let length = 0;
  const far = points.map(([x, y], i) => (length += i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0));
  const frames = points.map(([x, y], i) => ({ offset: length ? far[i] / length : i, transform: `translate(${x}px,${y}px) scale(${size})` }));
  const walk = node.animate(frames, { duration: (length / speed) * 1000, fill: "forwards" });
  await walk.finished;
  node.style.transform = frames.at(-1).transform;
  walk.cancel();
}

// The elk walks over the middle hill from right to left, behind the houses. In
// the gaps it stops and has a look around.
const elk = $("#elk");
const TRACKS = {
  wide: { ground: [[-9000, 528], [0, 528], [300, 512], [420, 522], [560, 546], [700, 550], [985, 545], [1180, 530], [1500, 512], [9000, 512]], stops: [925, 225] },
  upright: { ground: [[-9000, 628], [300, 628], [560, 636], [960, 636], [1300, 622], [1700, 606], [9000, 606]], stops: [930, 300] },
};
async function elkWalk() {
  const { ground, stops } = TRACKS[upright() ? "upright" : "wide"];
  const height = (x) => {
    const i = ground.findIndex(([edge]) => edge >= x);
    const [[ax, ay], [bx, by]] = [ground[i - 1], ground[i]];
    return ay + ((by - ay) * (x - ax)) / (bx - ax);
  };
  // It enters just outside the part of the street that can be seen.
  const edge = upright() ? ((street.scrollLeft + street.clientWidth) / street.scrollWidth) * 1600 : 1600 + side;
  let x = edge + 90;
  elk.classList.add("out");
  for (const next of [...stops.filter((stop) => stop < edge - 60), -side - 90]) {
    const between = ground.map(([at]) => at).filter((at) => at < x && at > next).reverse();
    elk.classList.add("walk");
    await stroll(elk, [x, ...between, next].map((at) => [at, height(at)]), 46, 0.84);
    elk.classList.remove("walk");
    x = next;
    if (next > 0) await pause(random(2500, 4000));
  }
  elk.classList.remove("out");
}
let grunt = Math.floor(random(0, 3));
elk.addEventListener("click", () => {
  grunt = (grunt % 3) + 1;
  speak(`elk${grunt}`);
  audio.effect("step");
  once(elk, "nod");
});

// Four children run out from behind a house, throw snowballs and run back.
const kids = $("#kids");
const children = $$(".kid", kids);
const balls = $("#balls");
const YARDS = {
  wide: { door: [966, 757], places: [[688, 742], [722, 774], [862, 744], [838, 776]], size: 1 },
  upright: { door: [292, 800], places: [[72, 786], [96, 822], [196, 788], [178, 824]], size: 0.95 },
};
let yard = null;
function puff([x, y]) {
  for (let i = 0; i < 6; i++) {
    const flake = make("circle", { cx: x, cy: y, r: random(1.2, 2.6).toFixed(1) }, balls);
    flake.animate(
      [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${random(-14, 14).toFixed(0)}px,${random(-12, 12).toFixed(0)}px)`, opacity: 0 }],
      { duration: random(300, 550), easing: "ease-out" },
    ).onfinish = () => flake.remove();
  }
}
/** One snowball from one child to a spot; the one who is meant may duck. */
async function snowball(from, to, meant) {
  once(children[from], "throw");
  await pause(300);
  const side = to[0] > yard.places[from][0] ? 1 : -1;
  const [x, y] = [yard.places[from][0] + side * 8, yard.places[from][1] - 44 * yard.size];
  const dodge = meant !== undefined && Math.random() < 0.35;
  const [ex, ey] = dodge ? [to[0] + side * 44, to[1] + 24] : to;
  const ball = make("circle", { r: 3.6 }, balls);
  const rise = random(16, 30);
  const frames = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return { transform: `translate(${(x + (ex - x) * t).toFixed(1)}px,${(y + (ey - y) * t - 4 * rise * t * (1 - t)).toFixed(1)}px)` };
  });
  if (dodge) setTimeout(() => once(children[meant], "duck"), 120);
  await ball.animate(frames, { duration: 520 + Math.abs(ex - x) * 1.2 }).finished;
  ball.remove();
  puff([ex, ey]);
  audio.effect("snow");
  if (meant !== undefined && !dodge) once(children[meant], "hit");
}
function throwOne(from) {
  const others = from < 2 ? [2, 3] : [0, 1];
  const meant = others[Math.floor(Math.random() * 2)];
  const [x, y] = yard.places[meant];
  return snowball(from, [x, y - 24 * yard.size], meant);
}
async function snowballFight() {
  const wide = !upright();
  yard = { ...YARDS[wide ? "wide" : "upright"] };
  const { door, places, size } = yard;
  const run = async (i, points) => {
    const child = children[i];
    child.classList.add("run");
    child.classList.toggle("left", points[1][0] < points[0][0]);
    await stroll(child, points, random(105, 125), size);
    child.classList.remove("run");
  };
  for (const child of children) child.style.transform = `translate(${door[0]}px,${door[1]}px) scale(${size})`;
  kids.classList.add("out");
  await Promise.all(places.map(async (place, i) => {
    await pause(i * 260);
    await run(i, [door, place]);
    children[i].classList.toggle("left", i > 1);
  }));
  const throws = [];
  for (let i = 0; i < 13; i++) {
    throws.push(throwOne([0, 2, 1, 3][i % 4]));
    await pause(random(420, 900));
  }
  await Promise.all(throws);
  if (wide) { // the last one goes astray
    children[0].classList.add("left");
    await snowball(0, [612, 706]);
    once(snowman, "hop");
    await pause(500);
  }
  yard = null;
  await Promise.all(places.map(async (place, i) => {
    await pause((3 - i) * 180);
    await run(i, [place, door]);
  }));
  kids.classList.remove("out");
}
let shout = Math.floor(random(0, 3));
children.forEach((child, i) => child.addEventListener("click", () => {
  shout = (shout % 3) + 1;
  speak(`kids${shout}`);
  if (yard && !child.classList.contains("run")) throwOne(i);
}));

// The squirrel dashes in, hides an acorn or digs up the one it hid before, has a
// quick look around and is gone again.
const squirrel = $("#squirrel");
const hoard = $("#hoard");
const PANTRY = {
  wide: { spots: [474, 742, 1112], y: 867, size: 1 },
  upright: { spots: [120, 520, 1080, 1480], y: 851, size: 1 },
};
const mounds = new Map(); // spot -> the little heap of snow over an acorn
function heap(spot, y) {
  const node = make("g", { transform: `translate(${spot} ${y})` }, hoard);
  make("path", { d: "M-19 3q3-6 9-7 4-6 11-5 8 0 11 6 6 1 8 6-19 6-39 0z", fill: "#b3aede" }, node);
  make("path", { d: "M-16 1q3-5 8-5 4-6 10-5 7 1 9 6 4 0 5 4-16 4-32 0z", fill: "#fff" }, node);
  mounds.set(spot, node);
  return node;
}
async function dig(x, y, left, times) {
  squirrel.classList.add("dig");
  for (let i = 0; i < times; i++) {
    puff([x + (left ? -14 : 14), y - 3]);
    if (i % 3 === 0) audio.effect("snow");
    await pause(170);
  }
  squirrel.classList.remove("dig");
}
/** Sits up and looks both ways: has anybody seen this? */
async function lookAround(left) {
  squirrel.classList.add("sit");
  await pause(random(450, 700));
  squirrel.classList.toggle("left", !left);
  await pause(random(400, 650));
  squirrel.classList.toggle("left", left);
  await pause(random(250, 450));
  squirrel.classList.remove("sit");
}
async function squirrelDash() {
  const phone = upright();
  const { spots, y, size } = PANTRY[phone ? "upright" : "wide"];
  const scale = 1600 / street.scrollWidth;
  const from = phone ? street.scrollLeft * scale : -side;
  const to = phone ? (street.scrollLeft + street.clientWidth) * scale : 1600 + side;
  const inView = spots.filter((spot) => spot > from + 50 && spot < to - 50);
  const middle = (from + to) / 2;
  const spot = inView.find((x) => mounds.has(x)) ?? inView[Math.floor(Math.random() * inView.length)]
    ?? spots.reduce((a, b) => (Math.abs(b - middle) < Math.abs(a - middle) ? b : a));
  const mound = mounds.get(spot);
  // In from the nearer side on wide screens, so that nobody waits for it.
  const left = phone ? Math.random() < 0.5 : spot > middle;
  const start = left ? to + 60 : from - 60;
  const stand = spot + (left ? 16 : -16); // the paws reach the spot
  const dash = async (a, b, speed) => {
    squirrel.classList.toggle("left", b < a);
    squirrel.classList.add("dash");
    await stroll(squirrel, [[a, y], [b, y]], speed, size);
    squirrel.classList.remove("dash");
  };
  squirrel.classList.toggle("carry", !mound);
  squirrel.style.transform = `translate(${start}px,${y}px) scale(${size})`;
  squirrel.classList.add("out");
  // Halfway it stops dead for a moment, as squirrels do.
  const halt = start + (stand - start) * 0.6;
  await dash(start, halt, 290);
  await pause(random(250, 500));
  await dash(halt, stand, 290);
  if (mound) {
    await dig(stand, y, left, 9);
    mound.remove();
    mounds.delete(spot);
    squirrel.classList.add("carry");
    await lookAround(left);
  } else {
    await lookAround(left);
    await dig(stand, y, left, 6);
    squirrel.classList.remove("carry");
    heap(spot, y).animate([{ opacity: 0 }, { opacity: 1 }], 300);
    await dig(stand, y, left, 4);
    await lookAround(left);
  }
  // Off again, on the shorter way out.
  await dash(stand, stand - from < to - stand ? from - 60 : to + 60, 350);
  squirrel.classList.remove("out", "carry");
}
// Half of the visitors find an acorn that has been in the snow for a while.
if (Math.random() < 0.5) {
  const { spots, y } = PANTRY[upright() ? "upright" : "wide"];
  heap(spots[upright() ? 0 : 1], y);
}
let chatter = Math.floor(random(0, 3));
squirrel.addEventListener("click", () => {
  chatter = (chatter % 3) + 1;
  speak(`squirrel${chatter}`);
});

// ---- between the two rows of houses ------------------------------------------
// Mr Pfennig on his round and the cat with three names. Both walk behind the tree
// and the front houses and come to the doors past the side of the signs. Further
// down the picture is nearer, so there they are a little larger.
const DOORS = {
  wide: { sternwarte: [142, 529], lesestube: [573, 569], poststube: [1096, 535], kaminzimmer: [1412, 553] },
  upright: { sternwarte: [108, 647], lesestube: [530, 648], poststube: [1092, 638], kaminzimmer: [1477, 640] },
};
/** Walks point by point and turns to where it is going. */
async function wander(node, points, speed, sizeAt) {
  let length = 0;
  const far = points.map(([x, y], i) => (length += i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0));
  if (!length) return;
  const put = ([x, y]) => `translate(${x}px,${y}px) scale(${sizeAt(y).toFixed(3)})`;
  const time = (length / speed) * 1000;
  const turns = points.slice(1).map(([x], i) => [x - points[i][0], (far[i] / length) * time]).filter(([way]) => way)
    .map(([way, when]) => setTimeout(() => node.classList.toggle("left", way < 0), when));
  node.classList.add("walk");
  const walk = node.animate(points.map((point, i) => ({ offset: far[i] / length, transform: put(point) })), { duration: time, fill: "forwards" });
  await walk.finished;
  turns.forEach(clearTimeout);
  node.style.transform = put(points.at(-1));
  walk.cancel();
  node.classList.remove("walk");
}
const houseNode = (slug) => $(`.house[data-house="${slug}"]`);
/** Somebody opens the door: for a moment it is bright inside. */
function glimpse(slug) {
  const house = houseNode(slug);
  house.classList.add("glimpse");
  setTimeout(() => house.classList.remove("glimpse"), 2600);
}
const fade = (node, from, to) => node.animate([{ opacity: from }, { opacity: to }], { duration: 450, fill: to ? "none" : "forwards" }).finished;
/** The part of the street in view, in units of the picture. */
function inView() {
  if (!upright()) return [-side, 1600 + side];
  const scale = 1600 / street.scrollWidth;
  return [street.scrollLeft * scale, (street.scrollLeft + street.clientWidth) * scale];
}

const postman = $("#postman");
const letters = $("#letters");
const manSize = (y) => (upright() ? 0.8 + (y - 640) * 0.0013 : 0.84 + (y - 530) * 0.0015);
/** Each round: where it starts, then the ways, each ending at a house that gets a letter, then the way out. */
function round() {
  const doors = DOORS[upright() ? "upright" : "wide"];
  const [from, to] = inView();
  if (!upright()) {
    return Math.random() < 0.6
      ? { door: "poststube", ways: [
        { to: "lesestube", path: [doors.poststube, [1012, 541], [996, 600], [940, 645], [700, 650], [645, 610], [628, 574], [600, 571]] },
        { to: "sternwarte", path: [[600, 571], [630, 576], [628, 620], [570, 652], [330, 652], [246, 600], [226, 540], [170, 531]] },
      ], out: [[170, 531], [226, 540], [238, 600], [170, 645], [from - 90, 645]] }
      : { door: "poststube", ways: [
        { to: "kaminzimmer", path: [doors.poststube, [1176, 541], [1192, 600], [1290, 612], [1316, 560], [1384, 555]] },
      ], out: [[1384, 555], [1500, 560], [1560, 590], [to + 90, 610]] };
  }
  const choices = {
    sternwarte: { ways: [{ to: "sternwarte", path: [[to + 60, 735], [215, 735], [196, 690], [186, 656], [136, 649]] }], out: [[136, 649], [186, 656], [190, 700], [130, 735], [from - 90, 735]] },
    lesestube: { ways: [{ to: "lesestube", path: [[to + 60, 735], [620, 735], [592, 696], [586, 657], [556, 650]] }], out: [[556, 650], [592, 656], [592, 705], [530, 738], [from - 90, 738]] },
    poststube: { door: "poststube", ways: [{ to: "backstube", path: [doors.poststube, [1016, 645], [1014, 700], [1017, 803]] }], out: [[1017, 803], [1012, 738], [from - 90, 735]] },
    kaminzimmer: { ways: [{ to: "kaminzimmer", path: [[from - 60, 735], [1395, 735], [1396, 690], [1394, 648], [1450, 642]] }], out: [[1450, 642], [1552, 648], [1572, 700], [to + 90, 735]] },
  };
  const seen = Object.keys(choices).filter((slug) => doors[slug][0] > from + 40 && doors[slug][0] < to - 40);
  return choices[seen[Math.floor(Math.random() * seen.length)] ?? "poststube"];
}
/** The letter leaves his hand and goes in at the door. */
async function deliver(slug, [x, y]) {
  const door = DOORS[upright() ? "upright" : "wide"][slug]?.[0] ?? x - 28;
  postman.classList.toggle("left", door < x);
  await pause(350);
  postman.classList.add("post");
  await pause(700);
  const size = manSize(y), start = [x + (door < x ? -17 : 17) * size, y - 41 * size];
  const letter = make("path", { d: "M-6-4H6V4H-6z", fill: "#fff" }, letters);
  postman.classList.remove("post");
  audio.effect("tap");
  await letter.animate([
    { transform: `translate(${start[0]}px,${start[1]}px)`, opacity: 1 },
    { transform: `translate(${(start[0] + door) / 2}px,${start[1] - 5}px) rotate(160deg)`, opacity: 1, offset: 0.6 },
    { transform: `translate(${door}px,${y - 24 * size}px) rotate(180deg) scale(.5)`, opacity: 0 },
  ], 520).finished;
  letter.remove();
  glimpse(slug);
  await pause(1300);
}
async function postRound() {
  const { door, ways, out } = round();
  const [x, y] = ways[0].path[0];
  postman.classList.toggle("left", ways[0].path[1][0] < x);
  postman.style.transform = `translate(${x}px,${y}px) scale(${manSize(y)})`;
  postman.classList.add("out");
  if (door) {
    glimpse(door);
    await fade(postman, 0, 1);
    await pause(600);
  }
  for (const { to, path } of ways) {
    await wander(postman, path, 48, manSize);
    await deliver(to, path.at(-1));
  }
  await wander(postman, out, 48, manSize);
  postman.classList.remove("out");
}
let news = Math.floor(random(0, 3));
postman.addEventListener("click", () => {
  news = (news % 3) + 1;
  speak(`post${news}`);
  once(postman, "salute");
});

// The cat goes from one of its homes to the next. On the way it sits down and
// washes, at the door it waits until somebody lets it in.
const stray = $("#stray");
const catSize = (y) => (upright() ? 0.95 + (y - 640) * 0.0012 : 0.92 + (y - 530) * 0.0014);
const PATHS = {
  // Kaminzimmer, behind the Spieluhr workshop, Lesestube; "sit" marks a place to wash
  wide: [["kaminzimmer", 1412, 554], ["sit", 1346, 556], ["", 1318, 560], ["", 1296, 610], ["spieluhr", 1236, 650], ["sit", 1104, 652], ["", 900, 652], ["", 700, 648], ["sit", 641, 621], ["", 632, 598], ["", 626, 573], ["lesestube", 573, 570]],
  // One stretch in each window's width: from behind the front house to the door
  upright: {
    sternwarte: [["", 294, 738], ["", 205, 738], ["sit", 166, 726], ["", 188, 695], ["", 184, 654], ["sternwarte", 108, 648]],
    lesestube: [["", 696, 738], ["", 620, 738], ["sit", 580, 728], ["", 596, 695], ["", 592, 654], ["lesestube", 530, 649]],
    poststube: [["", 908, 738], ["", 990, 738], ["sit", 1028, 728], ["", 1008, 695], ["", 1010, 644], ["poststube", 1092, 639]],
    kaminzimmer: [["", 1308, 738], ["", 1395, 738], ["sit", 1430, 728], ["", 1398, 695], ["", 1392, 646], ["kaminzimmer", 1477, 641]],
  },
};
let home = Math.random() < 0.5 ? "kaminzimmer" : "spieluhr"; // where it was let in last
const indoors = new Set(); // on phones: houses it is in at the moment
function catWay() {
  if (!upright()) {
    const { wide } = PATHS;
    const homes = ["kaminzimmer", "spieluhr", "lesestube"].filter((slug) => slug !== home);
    const next = homes[Math.floor(Math.random() * homes.length)];
    const [a, b] = [home, next].map((slug) => wide.findIndex(([name]) => name === slug));
    home = next;
    return a < b ? wide.slice(a, b + 1) : wide.slice(b, a + 1).reverse();
  }
  const [from, to] = inView();
  const seen = Object.keys(PATHS.upright).filter((slug) => DOORS.upright[slug][0] > from + 40 && DOORS.upright[slug][0] < to - 40);
  const slug = seen[Math.floor(Math.random() * seen.length)] ?? "lesestube";
  const way = PATHS.upright[slug];
  return indoors.delete(slug) ? [...way].reverse() : (indoors.add(slug), way);
}
async function wash() {
  stray.classList.add("sit");
  await pause(random(600, 1100));
  stray.classList.add("wash");
  await pause(random(2800, 4200));
  stray.classList.remove("wash");
  await pause(random(500, 1100));
  stray.classList.remove("sit");
}
async function catWalk() {
  const way = catWay();
  const door = ([name]) => name && name !== "sit" && name !== "spieluhr"; // into the workshop it goes by the back door
  const [, x, y] = way[0];
  stray.classList.toggle("left", way[1][1] < x);
  stray.style.transform = `translate(${x}px,${y}px) scale(${catSize(y)})`;
  stray.classList.add("out");
  if (door(way[0])) {
    glimpse(way[0][0]);
    await fade(stray, 0, 1);
    await pause(500);
  }
  let stretch = [way[0]];
  for (const point of way.slice(1)) {
    stretch.push(point);
    if (point[0] !== "sit" && point !== way.at(-1)) continue;
    await wander(stray, stretch.map(([, px, py]) => [px, py]), 58, catSize);
    if (point[0] === "sit") await wash();
    stretch = [point];
  }
  const last = way.at(-1);
  if (door(last)) {
    stray.classList.add("sit");
    await pause(random(1200, 2200));
    glimpse(last[0]);
    await pause(500);
    stray.classList.remove("sit");
    const gone = fade(stray, 1, 0);
    await gone;
    stray.getAnimations().forEach((animation) => animation.cancel());
  }
  stray.classList.remove("out");
}
let purr = Math.floor(random(0, 3));
stray.addEventListener("click", () => {
  purr = (purr % 3) + 1;
  speak(`stray${purr}`);
});

// The sleigh comes up behind the hill, passes the moon and leaves on the right.
// Its way is a chain of curves: a start, then two handles and an end for each.
const sleigh = $("#sleigh");
const WAYS = {
  phone: [[225, 500], [320, 470], [400, 385], [570, 349], [850, 342], [1200, 328], [1480, 328], [1600, 328], [1700, 330], [1800, 330]],
  tablet: [[-170, 330], [-60, 200], [20, 98], [136, 72], [600, 72], [1200, 110], [1800, 60]],
  wide: [[690, 350], [880, 230], [1040, 185], [1235, 185], [1340, 185], [1370, 218], [1500, 218], [1900, 218], [2300, 200], [2700, 150]],
};
function flight([start, ...rest], size) {
  const points = [start];
  for (let i = 0, from = start; i < rest.length; from = rest[i + 2], i += 3) {
    for (let step = 1; step <= 30; step++) {
      const t = step / 30, u = 1 - t;
      points.push([0, 1].map((k) => u ** 3 * from[k] + 3 * u * u * t * rest[i][k] + 3 * u * t * t * rest[i + 1][k] + t ** 3 * rest[i + 2][k]));
    }
  }
  let length = 0;
  const far = points.map(([x, y], i) => (length += i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0));
  const frames = points.map(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)], [bx, by] = points[Math.min(points.length - 1, i + 1)];
    return { offset: far[i] / length, transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${Math.atan2(by - ay, bx - ax).toFixed(3)}rad) scale(${size})` };
  });
  return { frames, duration: length * 12 };
}
function sleighRide() {
  const upright = matchMedia("(orientation:portrait)").matches;
  const way = upright && innerWidth <= 600 ? "phone" : upright && innerWidth <= 820 ? "tablet" : "wide";
  const { frames, duration } = flight(WAYS[way], way === "phone" ? 0.6 : 0.85);
  sleigh.classList.add("out");
  audio.sleighBells(Math.min(duration / 1000, 14), 0.05);
  return sleigh.animate(frames, { duration }).finished.then(() => sleigh.classList.remove("out"));
}
let wave = Math.floor(random(0, 3));
sleigh.addEventListener("click", () => {
  wave = (wave % 3) + 1;
  speak(`sleigh${wave}`);
  audio.sleighBells(1.7, 0.2);
  const ride = $(".ride", sleigh);
  ride.classList.remove("cheer");
  void ride.getBoundingClientRect();
  ride.classList.add("cheer");
});

// ---- one after the other -----------------------------------------------------
// The figures take turns, quick ones and slow ones in alternation, with a quiet
// moment in between. Whoever comes back from a house sees the next one, not the
// first one again.
const CAST = [[postman, postRound], [kids, snowballFight], [stray, catWalk], [sleigh, sleighRide], [elk, elkWalk], [squirrel, squirrelDash], [fox, foxWalk]];
/** Resolves once a figure was in the visible part of the street and has left it. */
function passed(node, ended) {
  return new Promise((done) => {
    let seen = false, waited = 0;
    const look = setInterval(() => {
      const { left, right } = node.getBoundingClientRect(), frame = street.getBoundingClientRect();
      const visible = right > frame.left && left < frame.right;
      if (visible) seen = true;
      else waited += 1;
      if (ended() || (!visible && (seen || waited > 30))) {
        clearInterval(look);
        done();
      }
    }, 500);
  });
}
async function takeTurns() {
  await pause(5000);
  for (let turn = Number(memory.get("turn", 0)) || 0; ; turn = (turn + 1) % CAST.length) {
    while (calm.matches || document.hidden) await pause(3000);
    memory.set("turn", turn);
    const [node, scene] = CAST[turn];
    const [from, to] = inView();
    const yardInView = !upright() || (from < 100 && to > 250); // on phones the children play in the first stretch
    if (node.classList.contains("out") || (node === kids && !yardInView)) {
      await pause(300);
      continue;
    }
    let over = false;
    await Promise.race([scene().then(() => (over = true)), passed(node, () => over)]);
    memory.set("turn", (turn + 1) % CAST.length);
    await pause(random(6000, 11000));
  }
}
takeTurns();
