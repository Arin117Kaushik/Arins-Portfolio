"use client";

import { useLayoutEffect, useRef } from "react";
import { GLYPHS } from "@/journey/art";

const STEP = 10, ROW = 19, FALL = 560, SWAP = 45; // the code's own grid, and milliseconds

/** Code that falls down a card and leaves its words behind. It is painted over the words, which are there and readable all along. */
export function Code() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = canvas.current!, card = el.parentElement!, x = el.getContext("2d");
    if (!x || document.documentElement.hasAttribute("data-calm")) return;
    const W = card.clientWidth, H = card.scrollHeight, dpr = Math.min(2, devicePixelRatio), own = getComputedStyle(card), box = card.getBoundingClientRect(), grown = box.width / card.offsetWidth; // it may be measured while the card is still growing
    el.width = W * dpr; el.height = H * dpr; el.style.height = `${H}px`;
    x.scale(dpr, dpr);
    const wait = Array.from({ length: Math.ceil(W / STEP) + 1 }, () => 90 + Math.random() * 300), code = own.getPropertyValue("--font-code");
    const pick = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
    // every letter: where it stands, what it is set in, and when the code gets to it
    const words = document.createTreeWalker(card, NodeFilter.SHOW_TEXT), range = document.createRange();
    let left: { l: number; t: number; w: number; h: number; font: string; ink: string; under: string; at: number; g: string }[] = [];
    for (let n = words.nextNode(); n; n = words.nextNode()) {
      const css = getComputedStyle(n.parentElement!), font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`, under = css.backgroundColor === "rgba(0, 0, 0, 0)" ? own.backgroundColor : css.backgroundColor;
      for (let i = 0; i < n.textContent!.length; i++) {
        if (n.textContent![i] === " ") continue;
        range.setStart(n, i); range.setEnd(n, i + 1);
        const r = range.getBoundingClientRect(), l = (r.left - box.left) / grown - card.clientLeft, t = (r.top - box.top) / grown - card.clientTop;
        left.push({ l, t, w: r.width / grown, h: r.height / grown, font, ink: css.color, under, at: wait[Math.max(0, Math.min(wait.length - 1, Math.floor(l / STEP)))] + (t / H) * FALL, g: pick() });
      }
    }
    let raf = 0, swapped = -SWAP, start = 0;
    const draw = (now: number) => {
      start ||= now;
      const t = now - start, swap = now - swapped > SWAP;
      if (swap) swapped = now;
      x.clearRect(0, 0, W, H);
      x.font = `500 ${ROW - 4}px ${code}`;
      for (let c = 0; c < wait.length; c += 2) {
        const head = Math.floor((((t - wait[c]) / FALL) * H) / ROW);
        for (let k = 0; k < 9; k++) {
          const y = head - k;
          if (y < 0 || y * ROW > H) continue;
          x.globalAlpha = k ? 0.7 * (1 - k / 9) : 1;
          x.fillStyle = k ? "#ff4f45" : "#d8fdff";
          x.fillText(GLYPHS[(c * 31 + y * 17 + (k ? 0 : Math.floor(t / SWAP))) % GLYPHS.length], c * STEP, y * ROW + ROW);
        }
      }
      x.globalAlpha = 1;
      left = left.filter((q) => t < q.at + 230);
      for (const q of left) {
        x.fillStyle = q.under; x.fillRect(q.l - 0.5, q.t, q.w + 1, q.h);
        if (t < q.at) continue;
        if (swap) q.g = pick();
        x.font = q.font; x.fillStyle = t < q.at + 70 ? "#fff" : q.ink; x.fillText(q.g, q.l, q.t + q.h * 0.773);
      }
      if (left.length || t < 400 + FALL * 1.4) raf = requestAnimationFrame(draw); else x.clearRect(0, 0, W, H);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={canvas} aria-hidden="true" />;
}
