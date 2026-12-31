import type { WorldId } from "../lib/content";

// The journey is a line of scenes. Position is measured in screens of scrolling; between two stops the footage
// runs at the speed it was recorded.

type Key = { at: number; sec: number };
export type Span = [from: number, to: number];
export type Stop = { id: string; world: WorldId; at: number };
type Film = "west" | "glitch" | "nest";

export const STOPS: Stop[] = [];
const rest = (id: string, world: WorldId, at: number) => { STOPS.push({ id, world, at }); return at; };

/** Seconds into each clip at the places we stop. */
export const SEC = { title: 0.5, book: 3.4, doors: 4.5, still: 0.45, n1: 2.5, n2: 4.8, n3: 6.75, n4: 11.3 };

const title = rest("title", "west", 0), book = rest("book", "west", 1.1);
const doors: Span = [book, book + 1.2];
const drive = rest("drive", "city", doors[1]);
const [, , c3] = [1, 2, 3].map((i) => rest(`c${i}`, "city", drive + i * 0.8));
const glitch: Span = [c3, c3 + 1.3];
const room = rest("room", "armoury", glitch[1]);
const flame: Span = [room, room + 1.1];
const still = rest("still", "nest", flame[1]);
const [n1, n2, n3] = [1, 2, 3].map((i) => rest(`n${i}`, "nest", still + i * 0.9));
const bench = rest("n4", "nest", n3 + 1.6);
const night: Span = [bench, bench + 1.1];
/** Total scrolling, in screens. The page is one screen taller. */
export const LENGTH = rest("camp", "camp", night[1]);

export const spans = { doors, glitch, flame, night };

const films: Record<Film, Key[]> = {
  west: [{ at: title, sec: SEC.title }, { at: book, sec: SEC.book }, { at: doors[1], sec: SEC.doors }],
  glitch: [{ at: glitch[0], sec: 0 }, { at: glitch[1], sec: 4 }],
  nest: [{ at: still, sec: SEC.still }, { at: n1, sec: SEC.n1 }, { at: n2, sec: SEC.n2 }, { at: n3, sec: SEC.n3 }, { at: bench, sec: SEC.n4 }],
};
/** How long each stretch takes, in seconds, for the parts that are not plain footage. */
const paces: [Span, number][] = [[doors, 2.3], [[drive, c3], 4.8], [glitch, 4], [flame, 2.8], [night, 5.4]];

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before the span, 1 after it. */
export const through = (p: number, [a, b]: Span) => clamp01((p - a) / (b - a));

/** Seconds into a clip at a scroll position. */
export function seconds(film: Film, p: number): number {
  const k = films[film];
  if (p <= k[0].at) return k[0].sec;
  for (let i = 1; i < k.length; i++) if (p < k[i].at) return lerp(k[i - 1].sec, k[i].sec, (p - k[i - 1].at) / (k[i].at - k[i - 1].at));
  return k[k.length - 1].sec;
}

/** Cruising speed here, in screens a second: the speed at which the footage looks exactly as it was played. */
export function pace(p: number, dir: number): number {
  const q = p + dir * 1e-4, set = paces.find(([[a, b]]) => q > a && q < b);
  if (set) return (set[0][1] - set[0][0]) / set[1];
  for (const k of Object.values(films)) for (let i = 1; i < k.length; i++) if (q > k[i - 1].at && q < k[i].at) return (k[i].at - k[i - 1].at) / (k[i].sec - k[i - 1].sec);
  return 0.5;
}

export const stop = (id: string) => STOPS.find((s) => s.id === id)!;
export const stopAt = (p: number) => STOPS.find((s) => Math.abs(p - s.at) < 0.002) ?? null;
export const nextStop = (p: number, dir: number) => (dir > 0 ? STOPS.find((s) => s.at > p + 0.002) : STOPS.findLast((s) => s.at < p - 0.002)) ?? null;
export const nearestStop = (p: number) => STOPS.reduce((a, b) => (Math.abs(b.at - p) < Math.abs(a.at - p) ? b : a));
/** How settled we are at a stop: 0 travelling, 1 arrived. */
export const settled = (p: number, id: string, lead = 0.4) => smooth(1 - Math.abs(p - stop(id).at) / lead);

const STARTS: [WorldId, number][] = [["west", 0], ["city", lerp(...doors, 0.5)], ["armoury", lerp(...glitch, 0.8)], ["nest", lerp(...flame, 0.55)], ["camp", lerp(...night, 0.47)]];
export const worldAt = (p: number): WorldId => STARTS.findLast(([, at]) => p >= at)![0];
export const worldSpan = (w: WorldId): Span => { const i = STARTS.findIndex(([id]) => id === w); return [STARTS[i][1], STARTS[i + 1]?.[1] ?? LENGTH]; };
/** Where the menu takes you: straight to what that world has to say. */
export const entrance = (w: WorldId) => stop({ west: "book", city: "c1", armoury: "room", nest: "n1", camp: "camp" }[w]).at;

export type Quad = [number, number, number, number, number, number, number, number]; // top left, top right, bottom right, bottom left
/** The projective transform that lays the unit square on a quad, row-major with a last value of 1. */
function unitToQuad(q: Quad) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
  return [a, b, c, d, e, f, g, h];
}
/** Where a point of the unit square lies on a quad. */
export function onQuad(q: Quad, u: number, v: number): [number, number] {
  const [a, b, c, d, e, f, g, h] = unitToQuad(q), z = g * u + h * v + 1;
  return [(a * u + b * v + c) / z, (d * u + e * v + f) / z];
}
/** Maps a quad's corners to the unit square. */
export function quadToUnit(q: Quad): number[] {
  const [x0, y0, , , x2, y2] = q, [a, b, c, d, e, f, g, h] = unitToQuad(q);
  // inverse, row-major [a b c; d e f; g h 1]; sign kept so points in front have a positive third value
  const m = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
  const s = Math.sign(m[8] + m[6] * ((x0 + x2) / 2) + m[7] * ((y0 + y2) / 2)) || 1;
  return m.map((v) => v * s);
}
