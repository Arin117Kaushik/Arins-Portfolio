// Everything drawn for the scenes: painted signs, billboards, doors, light trails. All original.
import type { Item } from "@/lib/content";

type Ctx = CanvasRenderingContext2D;
export type Fonts = Record<"west" | "city" | "armoury" | "nest" | "text", string>;

function board(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}
/** Repeatable noise, so signs wear the same way on every visit. */
function dice(seed: number) {
  let s = seed * 7919 + 13;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
/** Largest size at which the text fits the box. */
function fit(x: Ctx, text: string, font: string, w: number, h: number, spacing = 0) {
  x.letterSpacing = `${spacing * 100}px`;
  x.font = `100px ${font}`;
  const m = x.measureText(text);
  const size = Math.min((w / m.width) * 100, (h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)) * 100);
  x.letterSpacing = `${spacing * size}px`;
  x.font = `${size}px ${font}`;
  return x.measureText(text);
}
function center(x: Ctx, text: string, font: string, cx: number, cy: number, w: number, h: number, spacing = 0) {
  const m = fit(x, text, font, w, h, spacing);
  x.textAlign = "left";
  const y = cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  const left = cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
  return () => x.fillText(text, left, y);
}

/** Scrapes thin horizontal and speckled wear out of paint. */
function weather(x: Ctx, w: number, h: number, seed: number, amount: number) {
  const r = dice(seed);
  x.save();
  x.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 900 * amount; i++) {
    x.globalAlpha = 0.12 + r() * 0.5;
    x.fillRect(r() * w, r() * h, 6 + r() * r() * 90, 0.8 + r() * 2.2);
  }
  for (let i = 0; i < 2600 * amount; i++) {
    x.globalAlpha = 0.2 + r() * 0.6;
    x.beginPath();
    x.arc(r() * w, r() * h, r() * r() * 3.4, 0, 7);
    x.fill();
  }
  x.restore();
}

/** Big lettering for the sky or a wall, one or more lines. */
export function lettering(lines: string[], font: string, o: { w: number; h: number; color: string; shade?: string; wear?: number; seed?: number; spacing?: number }) {
  const [c, x] = board(o.w, o.h);
  const lh = o.h / lines.length;
  lines.forEach((line, i) => {
    const draw = center(x, line, font, o.w / 2, lh * (i + 0.5), o.w * 0.95, lh * 0.8, o.spacing);
    if (o.shade) {
      x.fillStyle = o.shade;
      for (let k = 14; k > 0; k--) { x.save(); x.translate(k * 0.55, k * 0.75); draw(); x.restore(); }
    }
    x.fillStyle = o.color;
    draw();
  });
  if (o.wear) weather(x, o.w, o.h, o.seed ?? 1, o.wear);
  return c;
}

const wrap = (x: Ctx, text: string, w: number) => {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (x.measureText(next).width > w && line) { out.push(line); line = word; } else line = next;
  }
  return [...out, line];
};

/** A roadside billboard made of light. Three layouts so no two read the same. */
export function billboard(p: Item, i: number, font: string, text: string) {
  const W = 1280, H = i === 1 ? 960 : 720;
  const [c, x] = board(W, H);
  const hue = ["#ff5a3c", "#4fe3ff", "#ffd23c"][i];
  x.fillStyle = "rgba(6,9,18,.86)";
  x.beginPath();
  x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, H - 90); x.lineTo(W - 90, H); x.lineTo(0, H);
  x.fill();
  x.strokeStyle = hue;
  x.lineWidth = 6;
  x.stroke();
  const { over, line } = p.sign!, word = p.name;
  // each board gets its own drawing, built from the road it stands on
  x.save();
  x.beginPath(); x.rect(0, 0, W, H); x.clip();
  x.strokeStyle = hue;
  if (i === 0) {
    x.globalAlpha = 0.9;
    for (let k = 0; k < 15; k++) { x.lineWidth = 1 + k * 0.9; x.beginPath(); x.moveTo(980, 250); x.lineTo(980 + (k - 7) * 170, H + 40); x.stroke(); }
    for (let k = 1; k < 9; k++) { x.lineWidth = 0.6 * k; const y = 250 + 470 * (k / 9) ** 2.2; x.beginPath(); x.moveTo(560, y); x.lineTo(W, y); x.stroke(); }
    x.fillStyle = hue; x.beginPath(); x.arc(980, 250, 128, Math.PI, 0); x.fill();
  } else if (i === 1) {
    x.lineWidth = 5;
    for (let k = 0; k < 17; k++) { x.globalAlpha = 1 - k / 20; x.beginPath(); x.ellipse(640, 330, 34 + k * 33, 250 - k * 12, k * 0.19, 0, 7); x.stroke(); }
  } else {
    const r = dice(5);
    for (let k = 0; k < 26; k++) { const h = 60 + r() * r() * 250; x.globalAlpha = 0.35 + r() * 0.65; x.fillStyle = hue; x.fillRect(716 + k * 22, H - h, 15, h); }
  }
  x.restore();
  x.globalAlpha = 1;
  x.fillStyle = "#fff";
  if (i === 1) {
    center(x, word.toUpperCase(), font, 640, 330, 940, 330)();
    x.textAlign = "center"; x.letterSpacing = "8px"; x.font = `500 58px ${text}`; x.fillText(over.toUpperCase(), 640, 660);
  } else {
    x.textAlign = "left"; x.letterSpacing = "6px"; x.font = `500 56px ${text}`; x.fillText(over.toUpperCase(), 64, 118);
    fit(x, word.toUpperCase(), font, i ? 1000 : 860, 286);
    x.fillText(word.toUpperCase(), 52, 436);
  }
  x.letterSpacing = "0px"; x.font = `500 58px ${text}`; x.fillStyle = "#f2f9ff"; x.textAlign = i === 1 ? "center" : "left";
  wrap(x, line, i === 1 ? 1020 : 640).forEach((l, k) => x.fillText(l, i === 1 ? 640 : 58, (i === 1 ? 752 : 528) + k * 66));
  return c;
}

/** One batwing door: louvres, frame and worn paint, lit from the street side. */
export function door(left: boolean) {
  const W = 560, H = 900;
  const [c, x] = board(W, H);
  const r = dice(left ? 3 : 8);
  if (!left) { x.translate(W, 0); x.scale(-1, 1); }
  const top = (u: number) => 96 - 84 * Math.sin(u * Math.PI * 0.5) ** 1.6; // low at the hinge, high in the middle
  const low = (u: number) => H - 74 + 66 * Math.sin(u * Math.PI * 0.5) ** 1.6;
  const shape = new Path2D();
  for (let i = 0; i <= 30; i++) shape.lineTo((i / 30) * W, top(i / 30));
  for (let i = 30; i >= 0; i--) shape.lineTo((i / 30) * W, low(i / 30));
  shape.closePath();
  x.save();
  x.clip(shape);
  const g = x.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, "#5a3a22"); g.addColorStop(0.5, "#7d5230"); g.addColorStop(1, "#6a4427");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // louvres
  for (let y = 190; y < H - 170; y += 34) {
    const s = x.createLinearGradient(0, y, 0, y + 34);
    s.addColorStop(0, "#b98655"); s.addColorStop(0.16, "#8d5f38"); s.addColorStop(0.72, "#4e3019"); s.addColorStop(0.8, "#150b05"); s.addColorStop(1, "#1d1008");
    x.fillStyle = s; x.fillRect(74, y, W - 148, 34);
  }
  // rails and stiles stand proud of the louvres
  const rail = (bx: number, by: number, bw: number, bh: number, up: boolean) => {
    const s = up ? x.createLinearGradient(bx, 0, bx + bw, 0) : x.createLinearGradient(0, by, 0, by + bh);
    s.addColorStop(0, "#a87647"); s.addColorStop(0.12, "#7f5431"); s.addColorStop(0.86, "#643f22"); s.addColorStop(1, "#2c1809");
    x.fillStyle = s; x.fillRect(bx, by, bw, bh);
  };
  rail(0, 0, W, 190, false); rail(0, H - 176, W, 176, false); rail(0, 0, 76, H, true); rail(W - 76, 0, 76, H, true); rail(76, 432, W - 152, 46, false);
  // grain, scratches and pale wear where hands push
  for (let i = 0; i < 1500; i++) {
    x.globalAlpha = r() * 0.17; x.fillStyle = r() > 0.55 ? "#1a0d04" : "#d3a273";
    const inFrame = r() > 0.5; x.fillRect(inFrame ? (r() > 0.5 ? r() * 70 : W - r() * 74) : r() * W, r() * H, inFrame ? 1.2 : 26 + r() * 120, inFrame ? 26 + r() * 150 : 1.1);
  }
  x.globalAlpha = 1;
  const hand = x.createRadialGradient(W - 40, 455, 10, W - 40, 455, 170);
  hand.addColorStop(0, "rgba(226,178,120,.42)"); hand.addColorStop(1, "rgba(226,178,120,0)");
  x.fillStyle = hand; x.fillRect(W - 220, 270, 220, 380);
  x.restore();
  x.strokeStyle = "#241206"; x.lineWidth = 7; x.stroke(shape);
  x.fillStyle = "#26221f"; for (const y of [150, H - 190]) { x.fillRect(0, y, 58, 30); x.fillStyle = "#6d655d"; for (const k of [14, 40]) { x.beginPath(); x.arc(k, y + 15, 4.5, 0, 7); x.fill(); } x.fillStyle = "#26221f"; }
  return c;
}

/** A tail light drawn out into a ribbon, brightest at the car. */
export function trail() {
  const [c, x] = board(64, 256);
  const img = x.createImageData(64, 256);
  for (let y = 0; y < 256; y++) for (let k = 0; k < 64; k++) {
    const d = Math.abs(k - 31.5) / 31.5, core = Math.exp(-((d * 5.5) ** 2)), halo = Math.exp(-((d * 2.1) ** 2)) * (1 - d), f = 1 - (y / 256) * 0.35, o = (y * 64 + k) * 4;
    img.data[o] = 255 * Math.min(1, core * 1.2 + halo * 0.62) * f; img.data[o + 1] = 255 * (core * 0.62 + halo * 0.05) * f; img.data[o + 2] = 255 * (core * 0.38 + halo * 0.035) * f; img.data[o + 3] = 255 * Math.min(1, core + halo * 0.7) * f;
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** A soft round flame or lamp, used for the match cut between two worlds. */
export function glow(inner: string, outer: string) {
  const [c, x] = board(256, 256);
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "#fff"); g.addColorStop(0.09, inner); g.addColorStop(0.3, outer); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return c;
}
