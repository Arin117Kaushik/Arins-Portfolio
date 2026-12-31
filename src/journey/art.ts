// Everything drawn for the scenes: painted signs, billboards, doors. All original.
import type { Item } from "@/lib/content";

type Ctx = CanvasRenderingContext2D;
export type Fonts = Record<"west" | "city" | "armoury" | "nest" | "code", string>;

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

/** What the falling code is written in, sixty-four to a sheet of eight by eight. */
export const GLYPHS = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ<>/\\|+=-*#$%&:;[]{}()?!^~_@.,'";
export function sheet(code: string) {
  const [c, x] = board(384, 512);
  x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `500 52px ${code}`;
  [...GLYPHS].forEach((g, i) => x.fillText(g, (i % 8) * 48 + 24, (i >> 3) * 64 + 50));
  return c;
}

const RED = "#ff4f45", CYAN = "#7cf3ff", YELLOW = "#fcee0a";
/** The skills in the plugin, as its folder lists them. */
const SKILLS = ["analytics-digest", "content-planner", "humanizer", "interviewer", "notes-writer", "post-writer", "profile-auditor", "publisher", "reply-drafter", "repurposer", "segment-campaigns"];

/** A screen over the street. Each shows its project at work: the folder of skills, the cut in a video, a task found in the noise. */
export function billboard(p: Item, i: number, code: string) {
  const W = 1280, H = 720, [c, x] = board(W, H), r = dice(5 + i), { over, line } = p.sign!, name = p.name.toUpperCase();
  const say = (t: string, left: number, y: number, size: number, color: string, weight = 500) => { x.font = `${weight} ${size}px ${code}`; x.fillStyle = color; x.fillText(t, left, y); return left + x.measureText(t).width; };
  const cursor = (left: number, y: number) => { x.fillStyle = YELLOW; x.fillRect(left + 12, y - 36, 26, 46); };
  x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, H - 70); x.lineTo(W - 70, H); x.lineTo(0, H); x.closePath();
  x.fillStyle = "rgba(11,5,7,.9)"; x.fill();
  x.strokeStyle = RED; x.lineWidth = 6; x.stroke();
  x.font = `700 40px ${code}`;
  const tab = x.measureText(over).width + 88;
  x.fillStyle = RED; x.beginPath(); x.moveTo(0, 0); x.lineTo(tab, 0); x.lineTo(tab - 34, 68); x.lineTo(0, 68); x.fill();
  say(over, 40, 48, 40, "#0b0507", 700);
  if (i === 0) {
    name.split(" ").forEach((w, k) => say(w, 44, 262 + k * 156, 164, CYAN, 800));
    x.font = `500 44px ${code}`;
    const rows = wrap(x, line, 760);
    let end = 0;
    rows.forEach((l, k) => { end = say(l, 52, 540 + k * 62, 44, "#fff"); });
    cursor(end, 540 + (rows.length - 1) * 62);
    SKILLS.forEach((s, k) => say(s, 890, 160 + k * 48, 34, RED));
  } else if (i === 1) {
    say(name, 40, 332, 292, CYAN, 800);
    for (let k = 0; k < 98; k++) { const cut = k >= 38 && k < 60, h = (cut ? 40 : 18) + r() * 74; x.fillStyle = cut ? YELLOW : RED; x.globalAlpha = cut ? 1 : 0.55; x.fillRect(52 + k * 12, 452 - h / 2, 6, h); }
    x.globalAlpha = 1;
    for (const k of [38, 60]) { x.fillStyle = YELLOW; x.fillRect(49 + k * 12 - 3, 384, 4, 136); }
    say("2:00", 52 + 38 * 12 - 122, 414, 40, YELLOW, 700); say("2:30", 52 + 60 * 12 + 14, 414, 40, YELLOW, 700);
    cursor(say(line, 52, 632, 44, "#fff"), 632);
  } else {
    x.wordSpacing = "-76px"; say(name, 44, 300, 252, CYAN, 800); x.wordSpacing = "0px";
    const noise = (n: number) => Array.from({ length: n }, () => (r() < 0.16 ? " " : GLYPHS[(r() * 58) | 0])).join("");
    for (let k = 0; k < 6; k++) {
      const y = 376 + k * 58;
      x.globalAlpha = 0.42;
      if (k !== 3) { say(noise(44 - (k === 5 ? 3 : 0)), 52, y, 44, RED); continue; }
      const from = say(noise(3) + " ", 52, y, 44, RED); x.globalAlpha = 1;
      const to = say(line, from + 10, y, 44, "#fff", 700); x.strokeStyle = YELLOW; x.lineWidth = 4; x.strokeRect(from - 8, y - 46, to - from + 62, 64); cursor(to, y);
      x.globalAlpha = 0.42; say(noise(3), to + 72, y, 44, RED); x.globalAlpha = 1;
    }
    x.globalAlpha = 1;
  }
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

/** What is left on a screen that has died: one square of light. */
export function pixel() {
  const [c, x] = board(64, 64);
  x.fillStyle = "#fff"; x.fillRect(24, 24, 16, 16);
  return c;
}

/** A soft round flame or lamp: the light that goes from world to world. */
export function glow(inner: string, outer: string) {
  const [c, x] = board(256, 256);
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "#fff"); g.addColorStop(0.09, inner); g.addColorStop(0.3, outer); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return c;
}
