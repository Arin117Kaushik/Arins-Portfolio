"use client";

import { useEffect, useRef, useState } from "react";
import { me, menu, type WorldId } from "@/lib/content";
import type { Ring } from "@/journey/ring";
import { Note } from "./marks";

type Props = {
  load: number; calm: boolean; loud: boolean;
  /** Coming back from the site: the way in closes first, then the menu is there. */
  back: boolean;
  onPick: (w: WorldId) => void; onNear: () => void; onSound: () => void;
  onUp: () => void; onOpen: () => void; onShut: () => void; onGone: () => void;
};

/** The way in is a menu. Nothing is chosen for you: a row fills under your hand, and the one you press opens the ring. */
export default function Loader(props: Props) {
  const { loud, back, onPick, onNear, onSound } = props;
  const canvas = useRef<HTMLCanvasElement>(null), root = useRef<HTMLDivElement>(null), ring = useRef<Ring | null>(null);
  const [over, setOver] = useState<WorldId | null>(null);
  const [picked, setPicked] = useState<WorldId | null>(null);
  const [away, setAway] = useState(false);
  const [home, setHome] = useState(!back);
  const now = useRef({ ...props, picked });
  useEffect(() => { now.current = { ...props, picked }; });

  useEffect(() => {
    let dead = false, state: "coming" | "here" | "broken" = "coming", raf = 0, shown = back ? 1 : 0, last = performance.now(), full = 0, here = 0, gone = false;
    const seen = back || sessionStorage.getItem("been") === "1";
    sessionStorage.setItem("been", "1");
    const end = () => { if (!dead) now.current.onGone(); };
    const arrive = () => {
      if (dead) return;
      const lost = !root.current?.contains(document.activeElement);
      setHome(true);
      if (lost) requestAnimationFrame(() => root.current?.querySelector("button")?.focus({ preventScroll: true }));
    };
    import("@/journey/ring").then(async ({ Ring }) => {
      if (dead || !canvas.current) return;
      const r = (ring.current = new Ring(canvas.current, () => now.current.onOpen(), end));
      if (process.env.NODE_ENV === "development") (window as unknown as { ring: Ring }).ring = r;
      if (seen) r.speed = 1.5;
      r.load = shown;
      await r.start();
      state = "here";
      here = performance.now();
      now.current.onUp();
      if (back) r.shut(() => now.current.onShut(), arrive);
      root.current?.setAttribute("data-drawn", ""); // the browser starts painting the page behind now, not when the menu leaves
    }).catch((e) => { if (dead) return; console.warn("The ring could not be drawn.", e); state = "broken"; now.current.onUp(); if (back) { now.current.onShut(); arrive(); } });
    const lean = (e: PointerEvent) => { if (ring.current) ring.current.mouse = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; };
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      shown += Math.max(-dt * 6, Math.min(dt * 1.6, now.current.load - shown));
      root.current?.style.setProperty("--load", `${shown}`);
      if (ring.current) { ring.current.load = Math.max(ring.current.load, shown); ring.current.calm = now.current.calm; }
      if (here && t - here > 500) root.current?.removeAttribute("data-warm");
      if (!now.current.picked || shown < 0.999) { full = 0; return; }
      full ||= t;
      if (gone || (state === "coming" && t - full < 1500) || (here && t - here < 500)) return;
      gone = true;
      cancelAnimationFrame(raf);
      setAway(true);
      if (state === "here") ring.current!.fire();
      else { now.current.onOpen(); setTimeout(end, 900); }
    };
    raf = requestAnimationFrame(tick);
    addEventListener("pointermove", lean, { passive: true });
    return () => { dead = true; cancelAnimationFrame(raf); removeEventListener("pointermove", lean); ring.current?.destroy(); ring.current = null; };
  }, [back]);

  // Nothing behind the menu can be reached until the ring opens. Not `inert` on the page: lifting that repaints
  // everything at once, right in the middle of the turn.
  useEffect(() => {
    if (away) return;
    const keep = (e: FocusEvent) => { if (!root.current?.contains(e.target as Node)) root.current?.querySelector("button")?.focus(); };
    document.addEventListener("focusin", keep);
    return () => document.removeEventListener("focusin", keep);
  }, [away]);

  const told = menu.find((m) => m.id === (picked ?? over));
  return (
    <div className="loader" ref={root} data-warm={back ? undefined : ""} data-back={!home || undefined} data-picked={!!picked || undefined} data-away={away || undefined}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="menu">
        <p className="who" aria-hidden="true">{me.name}</p>
        <nav aria-label="Where to begin">
          <ul onPointerLeave={() => setOver(null)}>
            {menu.map((m) => (
              <li key={m.id}>
                <button type="button" aria-disabled={(picked && picked !== m.id) || undefined} data-on={picked === m.id || undefined} onPointerEnter={() => { if (!picked && over !== m.id) { setOver(m.id); onNear(); } }}
                  onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setOver(m.id); }} onBlur={() => setOver(null)} onClick={() => { if (!picked) { setPicked(m.id); onPick(m.id); } }}>
                  <span>{m.name}</span><small>{m.where}</small>
                  <i aria-hidden="true"><span>{m.name}</span><small>{m.where}</small></i>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <p className="told">{told?.line ?? me.line}</p>
      </div>
      <button type="button" className="hush" data-sound="" aria-pressed={loud} aria-label="Sound" title={loud ? "Sound off" : "Sound on"} onClick={onSound}><Note on={loud} /></button>
      <p className="sr" role="status">{picked && !away ? "Loading" : ""}</p>
    </div>
  );
}
