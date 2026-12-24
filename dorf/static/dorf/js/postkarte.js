// The postcard in the post office: a winter picture, a greeting, a postmark.
import { $, $$, text } from "./core.js";
import { audio } from "./audio.js";

const SIZE = 1200;
const EDGE = 44;
const HEIGHT = 834; // of the picture, 4 : 3
const card = $("#card");
const pen = card.getContext("2d");
const greeting = $("#greeting");
const wishes = text("wishes").split("|");
const pictures = $$("#pictures button");
let wish = 0;
let image = null;

function lines(words, width) {
  const result = [];
  for (const paragraph of words.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && pen.measureText(longer).width > width) {
        result.push(line);
        line = word;
      } else line = longer;
    }
    result.push(line);
  }
  return result;
}

function postmark(x, y) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(-0.2);
  pen.globalAlpha = 0.85;
  pen.strokeStyle = pen.fillStyle = "#fffaf0";
  pen.lineWidth = 5;
  for (const radius of [92, 60]) {
    pen.beginPath();
    pen.arc(0, 0, radius, 0, Math.PI * 2);
    pen.stroke();
  }
  const now = new Date();
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = '700 30px "Alegreya Sans", sans-serif';
  pen.fillText(`${now.getDate()}.${now.getMonth() + 1}.`, 0, -15);
  pen.fillText(now.getFullYear(), 0, 17);
  pen.font = '700 20px "Alegreya Sans", sans-serif';
  const name = "LICHTERDORF ✶ ";
  for (let i = 0; i < name.length * 2; i++) {
    pen.save();
    pen.rotate((i / (name.length * 2)) * Math.PI * 2);
    pen.fillText(name[i % name.length], 0, -76);
    pen.restore();
  }
  pen.restore();
}

function draw() {
  pen.fillStyle = "#fffaf0";
  pen.fillRect(0, 0, SIZE, SIZE);
  if (image) {
    // Fill the frame, cut off what is too much.
    const width = SIZE - 2 * EDGE;
    const scale = Math.max(width / image.naturalWidth, HEIGHT / image.naturalHeight);
    const [w, h] = [width / scale, HEIGHT / scale];
    pen.drawImage(image, (image.naturalWidth - w) / 2, (image.naturalHeight - h) / 2, w, h, EDGE, EDGE, width, HEIGHT);
  }
  postmark(SIZE - EDGE - 130, EDGE + 128);

  pen.fillStyle = "#27305a";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  let size = 64;
  let rows;
  do {
    size -= 4;
    pen.font = `italic ${size}px Alegreya, Georgia, serif`;
    rows = lines(greeting.value.trim(), SIZE - 4 * EDGE);
  } while (size > 28 && rows.length * size * 1.18 > 210);
  const middle = EDGE + HEIGHT + 132;
  rows.forEach((row, i) => pen.fillText(row, SIZE / 2, middle + (i - (rows.length - 1) / 2) * size * 1.18));
  pen.font = '28px "Alegreya Sans", sans-serif';
  pen.fillStyle = "#6a5a4a";
  pen.fillText("maikksmt.github.io/lichterdorf", SIZE / 2, SIZE - 50);
}

function choose(button) {
  pictures.forEach((other) => other.setAttribute("aria-pressed", other === button));
  const picture = new Image();
  picture.addEventListener("load", () => {
    image = picture;
    draw();
  });
  picture.src = button.dataset.picture;
}
pictures.forEach((button) => button.addEventListener("click", () => choose(button)));

greeting.value = wishes[0];
greeting.addEventListener("input", draw);
$("#wish").addEventListener("click", () => {
  wish = (wish + 1) % wishes.length;
  greeting.value = wishes[wish];
  audio.effect("paper");
  draw();
});

const file = () =>
  new Promise((done) => card.toBlob((blob) => done(new File([blob], "lichterdorf.jpg", { type: "image/jpeg" })), "image/jpeg", 0.92));

$("#save").addEventListener("click", async () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await file());
  link.download = "lichterdorf.jpg";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
});

// Phones hand the picture straight to a messenger.
if (navigator.canShare?.({ files: [new File([""], "lichterdorf.jpg", { type: "image/jpeg" })] })) {
  $("#share").hidden = false;
  $("#share").addEventListener("click", async () => {
    try {
      await navigator.share({ files: [await file()] });
    } catch {
      // Closed without sending: nothing to do.
    }
  });
}

choose(pictures[0]);
Promise.all(["italic 60px Alegreya", '700 30px "Alegreya Sans"', '28px "Alegreya Sans"'].map((font) => document.fonts.load(font))).then(draw);
