"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

// Custom cursor: an instant dot + 4 corner brackets that snap to whatever's
// being hovered, damped independently like the old ring was. Fine pointers
// only — touch devices never see it. mix-blend-difference keeps it visible
// over both the black corridor and the bright signal accents.

const BRACKET_SIZE = 14;
const HOVER_PAD = 6;
const IDLE_HALF = 9;

type Corner = "tl" | "tr" | "bl" | "br";
const CORNERS: Corner[] = ["tl", "tr", "bl", "br"];

// Where the bracket div's own top-left must sit so its drawn corner (the
// angle of its two visible border sides) lands exactly on the target point.
const DRAW_OFFSET: Record<Corner, [number, number]> = {
  tl: [0, 0],
  tr: [-BRACKET_SIZE, 0],
  bl: [0, -BRACKET_SIZE],
  br: [-BRACKET_SIZE, -BRACKET_SIZE],
};

const CORNER_BORDER: Record<Corner, string> = {
  tl: "border-t border-l",
  tr: "border-t border-r",
  bl: "border-b border-l",
  br: "border-b border-r",
};

export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const bracketRefs = useRef<Record<Corner, HTMLDivElement | null>>({
    tl: null,
    tr: null,
    bl: null,
    br: null,
  });

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    document.documentElement.classList.add("custom-cursor");

    let x = innerWidth / 2;
    let y = innerHeight / 2;
    let seen = false;
    let last = performance.now();
    let raf: number;
    let currentTarget: Element | null = null;

    const pos = Object.fromEntries(
      CORNERS.map((c) => [c, { x, y }])
    ) as Record<Corner, { x: number; y: number }>;
    const targets = Object.fromEntries(
      CORNERS.map((c) => [c, { x, y }])
    ) as Record<Corner, { x: number; y: number }>;

    const setIdleTargets = () => {
      targets.tl = { x: x - IDLE_HALF, y: y - IDLE_HALF };
      targets.tr = { x: x + IDLE_HALF, y: y - IDLE_HALF };
      targets.bl = { x: x - IDLE_HALF, y: y + IDLE_HALF };
      targets.br = { x: x + IDLE_HALF, y: y + IDLE_HALF };
    };

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      seen = true;
      const el =
        e.target instanceof Element
          ? e.target.closest("a, button, [data-cursor-target]")
          : null;
      const acquired = el !== currentTarget;
      currentTarget = el;

      if (el) {
        const r = el.getBoundingClientRect();
        targets.tl = { x: r.left - HOVER_PAD, y: r.top - HOVER_PAD };
        targets.tr = { x: r.right + HOVER_PAD, y: r.top - HOVER_PAD };
        targets.bl = { x: r.left - HOVER_PAD, y: r.bottom + HOVER_PAD };
        targets.br = { x: r.right + HOVER_PAD, y: r.bottom + HOVER_PAD };
      } else {
        setIdleTargets();
      }

      if (acquired) {
        for (const c of CORNERS) {
          const node = bracketRefs.current[c];
          if (!node) continue;
          gsap.fromTo(
            node,
            { scale: el ? 1.6 : 0.6, opacity: el ? 0.4 : 1 },
            { scale: 1, opacity: 1, duration: 0.35, ease: "power3.out" }
          );
        }
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const k = 1 - Math.exp(-12 * dt);

      if (dot.current) {
        dot.current.style.opacity = seen ? "1" : "0";
        dot.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      }

      for (const c of CORNERS) {
        const p = pos[c];
        const t = targets[c];
        p.x += (t.x - p.x) * k;
        p.y += (t.y - p.y) * k;
        const node = bracketRefs.current[c];
        if (!node) continue;
        const [ox, oy] = DRAW_OFFSET[c];
        node.style.opacity = seen ? "1" : "0";
        node.style.transform = `translate(${p.x + ox}px, ${p.y + oy}px)`;
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.classList.remove("custom-cursor");
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-50 hidden md:block">
      <div
        ref={dot}
        className="absolute h-1.5 w-1.5 rounded-full bg-signal"
        style={{ opacity: 0 }}
      />
      {CORNERS.map((c) => (
        <div
          key={c}
          ref={(node) => {
            bracketRefs.current[c] = node;
          }}
          className={`absolute h-[14px] w-[14px] border-white ${CORNER_BORDER[c]}`}
          style={{ opacity: 0, mixBlendMode: "difference" }}
        />
      ))}
    </div>
  );
}
