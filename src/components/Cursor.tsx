"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** The arrow. It follows a real mouse only, lights up over anything that can be pressed, and is drawn by what it stands in (see .cursor). */
export function Cursor({ near, trail, children }: { near?: () => void; trail?: (x: number, y: number, press: boolean) => void; children?: ReactNode }) {
  const cursor = useRef<HTMLDivElement>(null), told = useRef({ near, trail });
  useEffect(() => { told.current = { near, trail }; });
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const root = document.documentElement, c = cursor.current!;
    root.setAttribute("data-cursor", "");
    let hot: Element | null = null;
    const move = (e: PointerEvent) => {
      c.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`; c.style.opacity = "1";
      const at = (e.target as Element).closest?.("a, button") ?? null;
      if (at !== hot) { hot = at; c.toggleAttribute("data-hot", !!at); if (at) told.current.near?.(); }
      told.current.trail?.(e.clientX, e.clientY, false);
    };
    const down = (e: PointerEvent) => { c.setAttribute("data-down", ""); told.current.trail?.(e.clientX, e.clientY, true); }, up = () => c.removeAttribute("data-down");
    const out = () => { c.style.opacity = "0"; };
    addEventListener("pointermove", move);
    addEventListener("pointerdown", down);
    addEventListener("pointerup", up);
    root.addEventListener("pointerleave", out);
    return () => { root.removeAttribute("data-cursor"); removeEventListener("pointermove", move); removeEventListener("pointerdown", down); removeEventListener("pointerup", up); root.removeEventListener("pointerleave", out); };
  }, []);
  return <div className="cursor" ref={cursor} aria-hidden="true">{children}<i /></div>;
}

const MOTES = 24;

/** Frieren keeps her mana hidden: a faint aura at rest, let go over a link, where a spell circle opens. Motes of it drift behind the hand, and a press casts a few more. */
export function MageCursor({ calm }: { calm: boolean }) {
  const air = useRef<HTMLDivElement>(null), last = useRef({ x: 0, y: 0, n: 0 });
  // drawn once, too faint to see, while the page is still arriving: the first time costs a few frames, and the hand would feel them
  useEffect(() => {
    if (!document.documentElement.hasAttribute("data-cursor")) return;
    for (const el of [...air.current!.children, air.current!.nextElementSibling!]) el.animate([{ transform: "translate(40px, 40px) scale(.9)", opacity: 0.02 }, { transform: "translate(60px, 60px) scale(.3)", opacity: 0.02 }], 2400);
  }, []);
  const trail = (x: number, y: number, press: boolean) => {
    const l = last.current;
    if (calm || (!press && Math.hypot(x - l.x, y - l.y) < 16)) return;
    l.x = x; l.y = y;
    for (let k = press ? 7 : 1; k--; ) {
      const m = air.current!.children[l.n++ % MOTES], a = Math.random() * Math.PI * 2, far = press ? 26 + Math.random() * 22 : 7, size = 0.45 + Math.random() * 0.75, from = `${x + 9 + Math.random() * 8}px, ${y + 12 + Math.random() * 12}px`;
      m.getAnimations().forEach((w) => w.cancel());
      m.animate([
        { transform: `translate(${from}) scale(${size})`, opacity: 0.95 },
        { transform: `translate(${from}) translate(${Math.cos(a) * far}px, ${Math.sin(a) * far - 20}px) scale(${size * 0.25})`, opacity: 0 },
      ], { duration: 800 + Math.random() * 500, easing: "cubic-bezier(.3, .55, .6, 1)" });
    }
  };
  return (
    <>
      <div className="motes" ref={air} aria-hidden="true">{Array.from({ length: MOTES }, (_, i) => <b key={i} />)}</div>
      <Cursor trail={trail}>
        <span className="aura" />
        <span className="spell" />
      </Cursor>
    </>
  );
}
