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
  const point = (i) => ({ x: own.stars[i][0] * 260, y: own.stars[i][1] * 190 });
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
if (!calm.matches) loop(drawSnow);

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
function foxWalk() {
  if (!calm.matches && !document.hidden) fox.classList.add("out");
}
fox.addEventListener("animationend", (event) => {
  if (event.target !== fox) return;
  fox.classList.remove("out");
  setTimeout(foxWalk, random(30000, 70000));
});
fox.addEventListener("click", () => speak("fox"));
setTimeout(foxWalk, 9000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !fox.classList.contains("out")) setTimeout(foxWalk, 12000);
});
