"use client";

import { useEffect, useRef } from "react";

// A word as stars and the lines between them. Each letter is a few strokes on a 1 by 1 grid; every corner is a star.
const LETTERS: Record<string, number[][]> = {
  a: [[0, 1, 0.5, 0, 1, 1], [0.22, 0.6, 0.78, 0.6]],
  b: [[0, 0, 0, 1, 0.7, 1, 1, 0.75, 0.7, 0.5, 0, 0.5], [0.7, 0.5, 0.92, 0.25, 0.65, 0, 0, 0]],
  d: [[0, 0, 0, 1, 0.6, 1, 1, 0.7, 1, 0.3, 0.6, 0, 0, 0]],
  e: [[1, 0, 0, 0, 0, 0.5, 0, 1, 1, 1], [0, 0.5, 0.75, 0.5]],
  g: [[1, 0.15, 0.6, 0, 0.1, 0.2, 0, 0.6, 0.3, 1, 0.9, 0.95, 1, 0.55, 0.6, 0.55]],
  h: [[0, 0, 0, 0.5, 0, 1], [1, 0, 1, 0.5, 1, 1], [0, 0.5, 1, 0.5]],
  i: [[0, 0, 0, 1]],
  k: [[0, 0, 0, 0.55, 0, 1], [0.95, 0, 0, 0.55, 0.95, 1]],
  l: [[0, 0, 0, 1, 0.9, 1]],
  m: [[0, 1, 0, 0, 0.5, 0.6, 1, 0, 1, 1]],
  n: [[0, 1, 0, 0, 1, 1, 1, 0]],
  o: [[0.5, 0, 0, 0.3, 0, 0.7, 0.5, 1, 1, 0.7, 1, 0.3, 0.5, 0]],
  r: [[0, 1, 0, 0.5, 0, 0, 0.7, 0, 1, 0.25, 0.7, 0.5, 0, 0.5], [0.45, 0.5, 1, 1]],
  s: [[1, 0.12, 0.6, 0, 0.1, 0.12, 0.05, 0.38, 0.95, 0.62, 0.9, 0.88, 0.4, 1, 0, 0.88]],
  t: [[0, 0, 0.5, 0, 1, 0], [0.5, 0, 0.5, 1]],
  u: [[0, 0, 0, 0.75, 0.3, 1, 0.7, 1, 1, 0.75, 1, 0]],
  v: [[0, 0, 0.5, 1, 1, 0]],
  w: [[0, 0, 0.25, 1, 0.5, 0.35, 0.75, 1, 1, 0]],
  y: [[0, 0, 0.5, 0.5, 1, 0], [0.5, 0.5, 0.5, 1]],
};
const TALL = 19, WIDE = 12.5, GAP = 9, PAD = 14;
const ROUND = 24000, HIDDEN = 0.1, DRAWN = 0.56, SLOW = 0.09, FADES = 0.82, GONE = 0.94; // one round: only sky, then the lines find each other, stay a while, and it is only sky again
const REST = 0.6; // how small a star of a word is while it hides

type Line = [number, number, number, number];
type Star = [x: number, y: number, size: number, dim: number];
function chart(word: string) {
  // a "/" starts a second row
  let seed = [...word].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), x = 0, y = 0, wide = 0;
  const roll = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), lines: Line[] = [], stars = new Map<string, Star>();
  for (const c of word.toLowerCase()) {
    if (c === "/") { x = 0; y += TALL * 1.75; continue; }
    if (c === " ") { x += WIDE * 0.8; continue; }
    const w = c === "i" ? 0 : c === "m" || c === "w" ? WIDE * 1.2 : WIDE, own = new Map<string, Star>();
    const star = (u: number, v: number) => { // a corner two strokes share is one star, and no star sits quite on the grid
      const k = `${u} ${v}`, at = own.get(k) ?? ([x + u * w + (roll() - 0.5) * 1.5, y + v * TALL + (roll() - 0.5) * 1.5, 0.5 + roll() ** 3 * 1.15, 0.08 + roll() ** 4 * 0.8] as Star); // most stars of a sky are faint, a few are not
      own.set(k, at);
      stars.set(`${x} ${y} ${k}`, at);
      return at;
    };
    for (const s of LETTERS[c]) for (let i = 2; i < s.length; i += 2) { const a = star(s[i - 2], s[i - 1]), b = star(s[i], s[i + 1]); lines.push([a[0], a[1], b[0], b[1]]); }
    x += w + GAP;
    wide = Math.max(wide, x - GAP);
  }
  // the lines come in no order, all over the word, so it is a pattern of stars for a while before it is a word
  const turns = lines.map((_, i) => i);
  for (let i = turns.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [turns[i], turns[j]] = [turns[j], turns[i]]; }
  return { w: wide, h: y + TALL, lines, turns, stars: [...stars.values()] };
}

/** The name is text for anyone who cannot see the sky. `live` runs the slow drawing; without it the lines simply stay. */
export function Constellation({ name, live, rows = name }: { name: string; live: boolean; rows?: string }) {
  const { w, h, lines, turns, stars } = chart(rows), root = useRef<SVGSVGElement>(null), n = lines.length, id = name.replace(/\s/g, "");
  const r = (v: number) => Math.round(v * 100) / 100;
  useEffect(() => {
    if (!live || !root.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const faint = root.current.querySelector(".faint")!, opts = { duration: ROUND, iterations: Infinity };
    const starts = turns.map((t) => HIDDEN + (t / n) * (DRAWN - HIDDEN - SLOW));
    const runs = [...faint.children].map((l, i) => l.animate([{ strokeDashoffset: 1, offset: 0 }, { strokeDashoffset: 1, offset: starts[i], easing: "ease-in-out" }, { strokeDashoffset: 0, offset: starts[i] + SLOW }, { strokeDashoffset: 0, offset: 1 }], opts));
    runs.push(faint.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: FADES, easing: "ease-in-out" }, { opacity: 0, offset: GONE }, { opacity: 0, offset: 1 }], opts));
    // at rest a star of the word is one more star of the sky; it wakes as the first line leaves or reaches it
    [...root.current.querySelectorAll(".star")].forEach((g, i) => {
      const [x, y, , dim] = stars[i], wakes = Math.min(...lines.map(([a, b, c, d], k) => (a === x && b === y ? starts[k] - SLOW * 0.4 : c === x && d === y ? starts[k] + SLOW * 0.5 : 1)));
      const wake = (rest: Keyframe, lit: Keyframe) => [{ ...rest, offset: 0 }, { ...rest, offset: wakes, easing: "ease-in-out" }, { ...lit, offset: wakes + SLOW }, { ...lit, offset: FADES, easing: "ease-in-out" }, { ...rest, offset: GONE }, { ...rest, offset: 1 }];
      runs.push(g.children[0].animate(wake({ opacity: 0 }, { opacity: 1 }), opts), g.children[1].animate(wake({ opacity: dim, transform: `scale(${REST})` }, { opacity: 1, transform: "none" }), opts));
    });
    return () => runs.forEach((a) => a.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the chart of a name is always the same
  }, [live, n, rows]);
  const strokes = lines.map(([a, b, c, d], i) => <line key={i} x1={r(a)} y1={r(b)} x2={r(c)} y2={r(d)} pathLength={1} style={{ "--n": r(i / n) } as React.CSSProperties} />);
  return (
    <>
      <span>{name}</span>
      <svg ref={root} aria-hidden="true" width={r(w + PAD * 2)} height={r(h + PAD * 2)} viewBox={`${-PAD} ${-PAD} ${r(w + PAD * 2)} ${r(h + PAD * 2)}`} style={{ "--size": r((h + PAD * 2) / (TALL + PAD * 2)) } as React.CSSProperties}>
        <defs><radialGradient id={`star-${id}`}><stop offset="0" stopColor="#dfeaff" stopOpacity=".9" /><stop offset=".3" stopColor="#a9c6ff" stopOpacity=".28" /><stop offset="1" stopColor="#a9c6ff" stopOpacity="0" /></radialGradient></defs>
        <g className="faint">{strokes}</g>
        <g className="glow">{strokes}</g>
        <g className="bold">{strokes}{stars.map(([x, y, s], i) => <circle key={`s${i}`} cx={r(x)} cy={r(y)} r={r(1.3 + s * 0.7)} />)}</g>
        {stars.map(([x, y, s], i) => <g key={i} className="star"><circle cx={r(x)} cy={r(y)} r={r(1.2 + s * s * 3.2)} fill={`url(#star-${id})`} /><circle cx={r(x)} cy={r(y)} r={r(s)} fill="#fff" style={{ transformOrigin: `${r(x)}px ${r(y)}px` }} /></g>)}
      </svg>
    </>
  );
}
