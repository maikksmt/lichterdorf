import { $, memory, say, loop, random, clamp, calm } from "./core.js";
import { audio } from "./audio.js";

const cat = $("#cat");
const head = $("#head");
const pupils = $("#pupils");
const lids = $(".lids");
const yarn = $("#yarn");

let joy = 0; // 0 to 1, rises while she is stroked
let idle = 0; // seconds without attention
let blink = random(2, 5);
let slow = 0;
let bliss = false;
let look = { x: 0, y: 0 };
let gaze = { x: 0, y: 0 };
let ball = { x: 890, speed: 0, turn: 0 };
let twitch = 0;
let said = "";
let quiet = 0; // seconds until she may mew again
let chat = random(9, 16); // seconds until she next feels like saying something

function mew(volume) {
  if (quiet > 0 || !audio.running) return;
  quiet = 6;
  chat = random(11, 24);
  twitch = 1;
  audio.mew(volume);
}

const speak = (key, values) => {
  if (said === key) return;
  said = key;
  say(key, values);
};
let name = memory.get("cat", "");
const hello = () => (name ? speak("named", { name }) : speak("hello"));
$("#name").value = name;
hello();

/** Pointer position in the drawing's own coordinates. */
function inside(event) {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(cat.getScreenCTM().inverse());
  return { x: point.x, y: point.y };
}

let last = null;
let held = false;
let lastHeart = 0;
function heart(event) {
  if (performance.now() - lastHeart < 420) return;
  lastHeart = performance.now();
  const box = $("#hearts").parentElement.getBoundingClientRect();
  const node = document.createElement("i");
  node.textContent = "♥";
  node.style.left = `${event.clientX - box.left + random(-20, 20)}px`;
  node.style.top = `${event.clientY - box.top - 20}px`;
  $("#hearts").append(node);
  setTimeout(() => node.remove(), 1800);
}

function pet(amount) {
  if (idle > 20) mew(0.5); // there you are again
  idle = 0;
  joy = clamp(joy + amount, 0, 1);
  if (joy > 0.85) speak("bliss");
  else if (joy > 0.35) speak("purr");
  else if (joy > 0.08) speak("like");
}

cat.addEventListener("pointerdown", (event) => {
  held = true;
  last = inside(event);
  if (last.y > 420 && last.x > 400 && last.x < 660) {
    said = "";
    speak("belly");
    $("#paw").classList.add("reach");
    setTimeout(() => $("#paw").classList.remove("reach"), 900);
    audio.effect("step");
  } else if (last.x > 200 && last.x < 460 && last.y < 200) {
    twitch = 1;
  }
});
addEventListener("pointerup", () => (held = false));
addEventListener("pointercancel", () => (held = false));
cat.addEventListener("pointermove", (event) => {
  const point = inside(event);
  look = { x: clamp((point.x - 334) / 300, -1, 1), y: clamp((point.y - 256) / 220, -1, 1) };
  const onCat = event.target.closest("#head,#body,#tail");
  // With a mouse, moving over her is enough. On a touchscreen, stroke.
  if (last && onCat && (held || event.pointerType === "mouse")) {
    const distance = Math.hypot(point.x - last.x, point.y - last.y);
    pet(Math.min(distance, 60) / 5200);
    if (joy > 0.5 && distance > 3) heart(event);
  }
  last = point;
});

$("#stroke").addEventListener("click", () => {
  pet(0.16);
  twitch = 1;
  const box = cat.getBoundingClientRect();
  if (joy > 0.3) mew(0.6);
  if (joy > 0.4) heart({ clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 });
});

$("#roll").addEventListener("click", () => {
  idle = 0;
  ball.speed = ball.x > 500 ? -random(380, 520) : random(380, 520);
  said = "";
  speak("yarn");
  audio.effect("step");
});

$("#naming").addEventListener("submit", (event) => {
  event.preventDefault();
  name = $("#name").value.trim();
  memory.set("cat", name);
  if (name) {
    said = "";
    speak("newname", { name });
    twitch = 1;
    slow = 1.6;
    mew(0.7);
  }
});

function draw(time, delta) {
  idle += delta;
  joy = Math.max(0, joy - delta * 0.022);
  const asleep = idle > 75;
  if (asleep) speak("asleep");
  else if (said === "asleep") hello();

  quiet = Math.max(0, quiet - delta);
  if (joy > 0.3 && audio.running) chat -= delta;
  if (chat < 0) mew(0.35 + joy * 0.3);
  audio.ambience("purr", !asleep && joy > 0.12 ? 0.25 + joy * 0.75 : 0, 0.7);
  audio.ambience("doze", asleep ? 0.45 : 0, 1.2);

  // Yarn rolls, bounces off the edges of the rug and slows down.
  if (Math.abs(ball.speed) > 4) {
    ball.x += ball.speed * delta;
    ball.turn += (ball.speed * delta) / 30;
    ball.speed *= 1 - delta * 0.55;
    if (ball.x < 60 || ball.x > 940) {
      ball.x = clamp(ball.x, 60, 940);
      ball.speed *= -0.7;
    }
    look = { x: clamp((ball.x - 334) / 300, -1, 1), y: 0.9 };
    yarn.setAttribute("transform", `translate(${ball.x.toFixed(1)} 505) rotate(${(ball.turn * 57.3).toFixed(1)})`);
  }

  gaze.x += (look.x - gaze.x) * Math.min(1, delta * 6);
  gaze.y += (look.y - gaze.y) * Math.min(1, delta * 6);
  pupils.setAttribute("transform", `translate(${(gaze.x * 9).toFixed(1)} ${(gaze.y * 6).toFixed(1)})`);

  blink -= delta;
  slow = Math.max(0, slow - delta);
  if (blink < -0.14) {
    blink = random(2.5, 6);
    if (joy > 0.6) slow = 1.3; // the slow blink that means trust
  }
  bliss = joy > (bliss ? 0.7 : 0.85); // so content that her eyes stay closed
  const shut = asleep || bliss || blink < 0 || slow > 0;
  cat.classList.toggle("shut", shut);
  cat.classList.toggle("asleep", asleep);
  lids.style.transform = `translateY(${(joy * 11).toFixed(1)}px)`;

  const still = calm.matches ? 0 : 1;
  const breath = Math.sin(time * (asleep ? 1.3 : 1.9)) * still;
  $("#body").style.transform = `scaleY(${(1 + breath * 0.012).toFixed(4)})`;
  twitch = Math.max(0, twitch - delta * 2);
  const ear = Math.sin(time * 30) * twitch * 7 * still;
  $("#earL").style.transform = `rotate(${(ear - joy * 9).toFixed(2)}deg)`;
  $("#earR").style.transform = `rotate(${(-ear * 0.6 + joy * 9).toFixed(2)}deg)`;
  head.style.transform = `translate(${(gaze.x * 5).toFixed(1)}px,${(breath * 2 + joy * 8 + (asleep ? 22 : 0)).toFixed(1)}px) rotate(${(joy * 5 + (asleep ? -4 : 0) + gaze.x * 1.5).toFixed(2)}deg)`;
  $("#tail").style.transform = `rotate(${(Math.sin(time * (0.7 + (1 - joy) * 0.5)) * (asleep ? 0.6 : 4) * still).toFixed(2)}deg)`;
}
loop(draw);
