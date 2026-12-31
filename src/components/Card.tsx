"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { Item } from "@/lib/content";
import { Code } from "./Code";
import { Mark } from "./marks";

const LEFT = ["c1", "c3", "n1", "n3", "a4", "a5", "a6"];

/** Where the card would sit if it were still inside the thing it tells about. */
function inside(card: HTMLElement, id: string) {
  const from = document.querySelector(`.spot[data-id="${id}"]:not([hidden])`)?.getBoundingClientRect(), to = card.getBoundingClientRect();
  if (!from) return null;
  const s = Math.min(0.8, Math.max(0.12, Math.min(from.width / to.width, from.height / to.height)));
  return `translate(${from.x + from.width / 2 - to.x - to.width / 2}px, ${from.y + from.height / 2 - to.y - to.height / 2}px) scale(${s})`;
}

/** Grows out of the billboard, weapon or place that was pressed, and goes back into it. */
export function Card({ item, closing, onClose, onGone }: { item: Item; closing: boolean; onClose: () => void; onGone: () => void }) {
  const card = useRef<HTMLDivElement>(null), play = useRef<Animation>(undefined), gone = useRef(onGone);
  useEffect(() => { gone.current = onGone; });
  useEffect(() => { if (!closing) card.current?.focus({ preventScroll: true }); }, [closing]);
  useLayoutEffect(() => {
    const el = card.current!, calm = document.documentElement.hasAttribute("data-calm"), running = play.current;
    // pressed again halfway, it turns round from where it is
    const { transform, opacity } = getComputedStyle(el), now = running && transform !== "none" ? transform : "none", seen = running ? opacity : "0";
    running?.cancel();
    const home = calm ? "none" : inside(el, item.id) ?? "translateY(14px) scale(.98)";
    const a = (play.current = closing
      ? el.animate([{ transform: now, opacity: seen }, { opacity: seen, offset: 0.4 }, { transform: home, opacity: 0 }], { duration: calm ? 160 : 320, easing: "cubic-bezier(.32,.72,0,1)", fill: "both" })
      : el.animate([{ transform: running ? now : home, opacity: seen }, { opacity: 1, offset: 0.3 }, { transform: "none", opacity: 1 }], { duration: calm ? 160 : 560, easing: "cubic-bezier(.32,.72,0,1)", fill: "both" }));
    if (closing) a.onfinish = () => gone.current();
  }, [closing, item.id]);

  return (
    <div className="card" data-world={item.world} data-side={LEFT.includes(item.id) ? "left" : "right"} role="dialog" aria-label={item.name} tabIndex={-1} ref={card} inert={closing}>
      <div className="seal">
        {item.world === "armoury"
          // eslint-disable-next-line @next/next/no-img-element -- a small, already sized picture
          ? <img src={`/plates/${item.id}.webp`} alt="" width={240} height={240} />
          : <Mark world={item.world} />}
      </div>
      <p className="kind">{item.world === "city" ? item.href?.replace("https://github.com/", "") : item.object}</p>
      <h2>{item.name}</h2>
      <p className="what">{item.line}</p>
      <dl>{item.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {item.href && <a className="go" href={item.href}>See it on GitHub</a>}
      <button type="button" className="shut" onClick={onClose} aria-label="Close"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
      {item.world === "city" && <Code />}
    </div>
  );
}
