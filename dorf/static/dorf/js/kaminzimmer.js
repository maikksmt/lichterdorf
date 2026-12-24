import { $, $$, memory, say, loop, fit, random, clamp, calm } from "./core.js";
import { audio } from "./audio.js";

// The picture is 1200 x 600, centred and always as high as the stage, like the
// SVG behind the canvas.
const stage = $(".stage");
const canvas = $("canvas", stage);
let width = 0, height = 0, scale = 1;
const pen = fit(canvas, (w, h) => {
  width = w;
  height = h;
  scale = h / 600;
});

let heat = clamp(memory.get("heat", 0.6), 0.3, 1);
let flare = 0;

// ---- fire -----------------------------------------------------------------
function sprite(stops) {
  const image = document.createElement("canvas");
  image.width = image.height = 64;
  const brush = image.getContext("2d");
  const gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([at, colour]) => gradient.addColorStop(at, colour));
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 64, 64);
  return image;
}
const hot = sprite([[0, "rgba(255,226,150,.85)"], [0.4, "rgba(255,170,70,.4)"], [1, "rgba(255,120,40,0)"]]);
const warm = sprite([[0, "rgba(255,140,60,.6)"], [0.5, "rgba(225,75,40,.25)"], [1, "rgba(180,40,40,0)"]]);

const flames = [];
const sparks = [];
const box = new Path2D("M456 544V376q0-98 144-98t144 98v168z");

function addFlame() {
  const x = random(-1, 1) * random(0.4, 1) * (62 + heat * 58);
  flames.push({
    x: 600 + x,
    y: random(504, 522),
    drift: -x * 0.35,
    speed: random(120, 230) * (0.55 + heat * 0.65),
    age: 0,
    life: random(0.6, 1.25) * (0.6 + heat * 0.55),
    size: random(46, 88) * (0.62 + heat * 0.55),
    phase: random(0, 6.3),
  });
}

const logs = [
  [530, 520, 150, 0.03], [668, 521, 145, -0.05], [600, 497, 156, 0.02], [560, 477, 118, 0.28], [642, 475, 118, -0.3],
];
function drawLog([x, y, length, angle]) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  pen.fillStyle = "#4d2f33";
  pen.beginPath();
  pen.roundRect(-length / 2, -13, length, 26, 12);
  pen.fill();
  pen.fillStyle = "#6f4238";
  pen.fillRect(-length / 2 + 10, -11, length - 24, 6);
  pen.fillStyle = "#a87455";
  pen.beginPath();
  pen.ellipse(length / 2 - 7, 0, 8, 12, 0, 0, 7);
  pen.fill();
  pen.strokeStyle = "#7a4c3f";
  pen.lineWidth = 2;
  pen.beginPath();
  pen.ellipse(length / 2 - 7, 0, 4, 6, 0, 0, 7);
  pen.stroke();
  pen.restore();
}

let owed = 0;
function draw(time, delta) {
  heat = Math.max(0.12, heat - delta / 900); // a log lasts about five minutes
  flare = Math.max(0, flare - delta * 0.8);
  pen.clearRect(0, 0, width, height);
  pen.save();
  pen.translate(width / 2 - 600 * scale, height / 2 - 300 * scale);
  pen.scale(scale, scale);
  pen.save();
  pen.clip(box);

  const flicker = 0.86 + Math.sin(time * 7.3) * 0.05 + Math.sin(time * 12.1 + 1) * 0.05 + Math.sin(time * 2.2) * 0.04;
  const back = pen.createRadialGradient(600, 520, 10, 600, 490, 230);
  back.addColorStop(0, `rgba(240,110,50,${0.75 * flicker * (0.4 + heat * 0.6)})`);
  back.addColorStop(1, "rgba(120,30,40,0)");
  pen.fillStyle = back;
  pen.fillRect(440, 260, 320, 300);

  const count = Math.round(2 + heat * 3);
  logs.slice(0, count).forEach(drawLog);
  pen.fillStyle = "#ff8a3c";
  for (let i = 0; i < 16; i++) {
    pen.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(time * 0.9 + i * 1.7));
    pen.beginPath();
    pen.ellipse(486 + i * 15.5, 538 - (i % 3) * 3, 9, 5, 0, 0, 7);
    pen.fill();
  }

  owed += delta * (26 + heat * 80 + flare * 90);
  while (owed > 1) {
    addFlame();
    owed--;
  }
  pen.globalCompositeOperation = "lighter";
  for (let i = flames.length - 1; i >= 0; i--) {
    const flame = flames[i];
    flame.age += delta;
    const t = flame.age / flame.life;
    if (t >= 1) {
      flames.splice(i, 1);
      continue;
    }
    flame.y -= flame.speed * delta;
    flame.x += (flame.drift + Math.sin(time * 5 + flame.phase) * 22) * delta;
    const size = flame.size * (1 - t * 0.75);
    pen.globalAlpha = Math.min(1, t * 7) * (1 - t) * 0.9;
    pen.drawImage(t < 0.42 ? hot : warm, flame.x - size / 2, flame.y - size * 0.85, size, size * 1.7);
  }
  if (Math.random() < delta * (0.8 + heat * 2.5 + flare * 40)) {
    sparks.push({ x: random(530, 670), y: 480, vx: random(-22, 22), vy: random(-170, -90), age: 0 });
  }
  pen.fillStyle = "#ffcf7a";
  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    spark.age += delta;
    if (spark.age > 1.6) { sparks.splice(i, 1); continue; }
    spark.x += (spark.vx + Math.sin(time * 6 + i) * 20) * delta;
    spark.y += spark.vy * delta;
    pen.globalAlpha = 1 - spark.age / 1.6;
    pen.beginPath();
    pen.arc(spark.x, spark.y, 1.8, 0, 7);
    pen.fill();
  }
  pen.restore();
  pen.restore();
  stage.style.setProperty("--glow", (flicker * (0.35 + heat * 0.65)).toFixed(3));
}
if (calm.matches) {
  // A still fire: let it settle once, then only redraw when wood is added.
  for (let i = 0; i < 80; i++) draw(i / 40, 1 / 40);
} else {
  loop(draw);
}

const mood = () => say(heat < 0.32 ? "low" : heat < 0.8 ? "good" : "high");
mood();
setInterval(() => {
  mood();
  memory.set("heat", heat);
  mix();
}, 8000);

$("#log").addEventListener("click", () => {
  if (heat > 0.93) return say("full");
  heat = Math.min(1, heat + 0.33);
  flare = 1;
  audio.effect("log");
  memory.set("heat", heat);
  mood();
  mix();
  if (calm.matches) for (let i = 0; i < 80; i++) draw(i / 40, 1 / 40);
});

// ---- sounds ---------------------------------------------------------------
const sliders = $$("[data-sound]");
const loudness = { fire: 1.5, wind: 0.7, kettle: 1.6, clock: 0.7, purr: 1 };
const source = { purr: "doze" }; // the cat by the fire is half asleep
function mix() {
  for (const slider of sliders) {
    const { sound } = slider.dataset;
    let volume = (slider.value / 100) ** 1.6 * loudness[sound];
    if (sound === "fire") volume *= 0.5 + heat * 0.5;
    audio.ambience(source[sound] ?? sound, volume);
  }
}
const saved = memory.get("mixer", {});
for (const slider of sliders) {
  if (slider.dataset.sound in saved) slider.value = saved[slider.dataset.sound];
  slider.addEventListener("input", () => {
    mix();
    memory.set("mixer", Object.fromEntries(sliders.map((s) => [s.dataset.sound, +s.value])));
  });
}
mix();

// ---- only the fire --------------------------------------------------------
let lock = null;
async function keepAwake() {
  try {
    lock = await navigator.wakeLock?.request("screen");
  } catch { /* not allowed right now, the fire burns anyway */ }
}
function focus(on) {
  document.body.classList.toggle("only-fire", on);
  if (on) {
    keepAwake();
    document.documentElement.requestFullscreen?.().catch(() => {});
    stage.tabIndex = -1;
    stage.focus({ preventScroll: true });
  } else {
    lock?.release();
    lock = null;
    if (document.fullscreenElement) document.exitFullscreen();
    $("#focus").focus({ preventScroll: true });
  }
}
$("#focus").addEventListener("click", () => focus(true));
stage.addEventListener("click", () => document.body.classList.contains("only-fire") && focus(false));
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.body.classList.contains("only-fire")) focus(false);
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && document.body.classList.contains("only-fire")) focus(false);
});

const now = new Date();
$("#hands").setAttribute("d", [[now.getHours() * 30 + now.getMinutes() / 2, 10], [now.getMinutes() * 6, 15]]
  .map(([degrees, length]) => {
    const a = (degrees - 90) * Math.PI / 180;
    return `M600 98l${(Math.cos(a) * length).toFixed(1)} ${(Math.sin(a) * length).toFixed(1)}`;
  }).join(""));
