"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { projects, type Item } from "@/lib/content";
import { inside } from "./Card";

/** The copies a body leaves behind when time slows, the nearest first. */
const ECHO = ["#15f2c4", "#08a9c9", "#1d56d8", "#ffe600"];

/** A project, opened as one of the game's own screens. It leaves its billboard while the street stands still, and goes back into it. */
export function Panel({ item, closing = false, warm = false, onClose, onGone, onGo }: { item: Item; closing?: boolean; warm?: boolean; onClose?: () => void; onGone?: () => void; onGo?: (id: string) => void }) {
  const root = useRef<HTMLDivElement>(null), rig = useRef<HTMLDivElement>(null), tilt = useRef<HTMLDivElement>(null), film = useRef<HTMLVideoElement>(null), gone = useRef(onGone);
  const at = projects.findIndex((p) => p.id === item.id), side = at % 2 ? "right" : "left", show = item.show;
  useEffect(() => { gone.current = onGone; });
  useEffect(() => { if (!closing && !warm) root.current?.focus({ preventScroll: true }); }, [closing, warm]);
  useLayoutEffect(() => {
    const el = rig.current!, echoes = [...tilt.current!.querySelectorAll<HTMLElement>(".echo")], calm = document.documentElement.hasAttribute("data-calm");
    const { transform, opacity } = getComputedStyle(el), running = el.getAnimations().length > 0, now = running ? transform : "none", seen = running ? opacity : closing ? "1" : "0";
    for (const e of [el, ...echoes]) for (const a of e.getAnimations()) a.cancel();
    const home = calm ? "none" : inside(el, item.id) ?? "translateY(40px)", ease = "cubic-bezier(.16,1,.3,1)";
    if (closing) {
      el.animate([{ transform: now, opacity: seen }, { opacity: seen, offset: 0.55 }, { transform: home, opacity: 0 }], { duration: calm ? 160 : 300, easing: "cubic-bezier(.5,0,.2,1)", fill: "both" }).onfinish = () => gone.current?.();
      return;
    }
    el.animate([{ transform: running ? now : home, opacity: seen }, { opacity: 1, offset: 0.16 }, { transform: "none", opacity: 1 }], { duration: calm ? 160 : 620, easing: ease, fill: "both" });
    if (!calm) echoes.forEach((e, i) => e.animate([{ transform: home, opacity: 0 }, { opacity: 0.95, offset: 0.1 }, { opacity: 0.9, offset: 0.7 }, { transform: "none", opacity: 0 }], { duration: 760, delay: 45 + i * 55, easing: ease, fill: "both" }));
  }, [closing, item.id]);
  useEffect(() => {
    const calm = document.documentElement.hasAttribute("data-calm");
    if (warm) return;
    if (!closing && !calm) void film.current?.play().catch(() => {});
    if (closing || calm || !matchMedia("(pointer: fine) and (min-width: 1000px)").matches) return;
    // it hangs in front of the eye, a little turned towards the poster it came from, and follows the pointer
    const lean = (x: number, y: number) => { tilt.current!.style.transform = `rotateY(${(side === "left" ? 3.2 : -3.2) + x * 2.4}deg) rotateX(${y * -1.8}deg)`; };
    const move = (e: PointerEvent) => lean(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    lean(0, 0);
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, [closing, warm, side]);

  return (
    <div className="panel" data-side={side} role="dialog" aria-label={item.name} tabIndex={-1} ref={root} inert={closing || warm} aria-hidden={warm || undefined} data-warm={warm || undefined}>
      <div className="tilt" ref={tilt}>
        {ECHO.map((c, i) => <i key={c} className="echo" style={{ background: c, zIndex: -1 - i }} aria-hidden="true" />)}
        <div className="rig" ref={rig}>
          <i className="bar" aria-hidden="true" />
          <div className="slab">
            <div className="inner">
              <header><h2>{item.name}</h2><p>{item.line}</p></header>
              <div className="show">
                {show?.kind === "film" && <video ref={film} src={`/show/${item.id}.mp4`} poster={`/show/${item.id}.webp`} width={1200} height={750} muted loop playsInline preload="metadata" aria-label={show.alt} />}
                {show?.kind === "compare" && (
                  <div className="compare">
                    <p>{show.ask}</p>
                    <dl><div><dt>Without the skill</dt><dd>{show.without}</dd></div><div><dt>With the skill</dt><dd>{show.with}</dd></div></dl>
                  </div>
                )}
              </div>
              <dl className="story">{item.story?.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              <dl className="facts">{item.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              <footer>
                {item.href && <a className="go" href={item.href}>See it on GitHub</a>}
                <span>
                  {[[-1, "←", "Previous"], [1, "→", "Next"]].map(([d, key, word]) => { const to = projects[at + Number(d)]; return to && <button key={key} type="button" onClick={() => onGo?.(to.id)} aria-label={`${word} project: ${to.name}`}><kbd>{key}</kbd><b>{word}</b></button>; })}
                  <button type="button" className="shut" onClick={onClose}><kbd>Esc</kbd><b>Close</b></button>
                </span>
              </footer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
