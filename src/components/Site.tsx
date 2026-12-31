"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { about, credits, items, me, worlds, type Item, type WorldId } from "@/lib/content";
import type { Places } from "@/journey/camp";
import type { Journey, State } from "@/journey/journey";
import { LENGTH, smooth, spans, worldSpan } from "@/journey/timeline";
import { sound } from "@/journey/sound";
import { Book, type BookHandle } from "./Book";
import { Card } from "./Card";
import { Constellation } from "./Constellation";
import Loader from "./Loader";
import { Calm, Halo, Mark, Note } from "./marks";

const order: WorldId[] = ["west", "city", "armoury", "nest", "camp"];
const first: State = { ready: false, progress: 0, world: "west", stop: null, open: null, beside: null, waiting: false, phone: false };

/** Hangs the constellations in the open sky, clear of the ring. Without the picture the links stay a plain list. */
function place(camp: HTMLElement, at: Places) {
  const now = `${at}`;
  if (camp.dataset.at === now) return;
  camp.dataset.at = now;
  camp.toggleAttribute("data-sky", !!at);
  camp.querySelectorAll<HTMLElement>("li").forEach((li, i) => { li.style.transform = at ? `translate(clamp(-6px, ${at[i][0]}px - 50%, 100vw - 100% - 2px), ${at[i][1]}px) translateY(-50%)` : ""; });
}

/** Progress along the nav: every world gets an equal length of line, however long its scroll is. */
function along(p: number) {
  for (let i = 0; i < 5; i++) {
    const [a, b] = worldSpan(order[i]);
    if (p < b || i === 4) return i === 4 ? 1 : (i + Math.max(0, (p - a) / (b - a))) / 4;
  }
  return 1;
}

export default function Site() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const journey = useRef<Journey | null>(null);
  const book = useRef<BookHandle>(null);
  const spots = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const camp = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLElement>(null);
  const rack = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const start = useRef<WorldId | null>(null); // picked at the ring before the journey was there
  const [s, setS] = useState<State>(first);
  const [held, setHeld] = useState<Item | null>(null); // the card on screen, which outlives being open by the time it takes to go back
  const [dress, setDress] = useState<WorldId>("west"); // the world the top bar is dressed for: it follows once its words have faded
  const [loud, setLoud] = useState(false);
  const [calm, setCalm] = useState(false);
  const [seated, setSeated] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- kept in the browser, so it is only known here
  useEffect(() => { setCalm(localStorage.getItem("calm") === "1"); }, []);
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  /** Night falls before the work page, which begins in the dark. */
  const leave = { onClick: () => { sound().press(); router.prefetch("/work"); }, onNavigate: (e: { preventDefault: () => void }) => { e.preventDefault(); setLeaving(true); setTimeout(() => router.push("/work"), 480); } };
  const [broken, setBroken] = useState(false);
  const [ring, setRing] = useState<"first" | "back" | null>("first"); // on screen, and how it came
  const [menu, setMenu] = useState(true); // the world is still behind it
  const up = useRef<() => void>(undefined);

  useEffect(() => {
    let dead = false, last = performance.now();
    if (process.env.NODE_ENV === "development") (window as unknown as { sound: unknown }).sound = sound();
    const css = getComputedStyle(document.documentElement);
    const font = (k: string) => css.getPropertyValue(`--font-${k}`).trim();
    // The ring first, then the worlds behind it: started together they fight for the graphics card and both come late
    const ring = new Promise<void>((r) => { up.current = r; setTimeout(r, 3000); });
    Promise.all([import("@/journey/journey"), ring]).then(([{ Journey }]) => {
      if (dead || !canvas.current) return;
      try {
        const j = new Journey(canvas.current, { west: font("west"), city: font("city"), armoury: font("armoury"), nest: font("nest"), code: font("code") }, setS, (f) => {
          const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          book.current?.frame(f.book, dt, f.mouse);
          line.current?.style.setProperty("--along", `${along(f.p)}`);
          if (title.current) { title.current.style.opacity = `${f.title}`; title.current.style.transform = `translate3d(${f.mouse[0] * -9}px, ${f.mouse[1] * -6 - (1 - f.title) * 40}px, 0)`; title.current.style.visibility = f.title < 0.02 ? "hidden" : "visible"; }
          if (camp.current) { camp.current.style.visibility = f.camp < 0.02 ? "hidden" : "visible"; [...camp.current.children].forEach((el, i) => { (el as HTMLElement).style.opacity = `${smooth(f.camp * 1.7 - i * 0.35)}`; }); if (f.camp > 0.02) place(camp.current, f.places); }
          if (rack.current) { const out = smooth((f.p - spans.night[0]) / 0.22); rack.current.style.opacity = out ? `${1 - out}` : ""; rack.current.style.visibility = out < 1 ? "" : "hidden"; } // it goes out with Hallownest
          if (foot.current) { foot.current.style.opacity = `${f.camp}`; foot.current.style.visibility = f.camp < 0.02 ? "hidden" : "visible"; }
          if (spots.current) spots.current.style.opacity = `${f.veil}`;
          for (const el of (spots.current?.children ?? []) as Iterable<HTMLElement>) {
            const at = f.spots.find((q) => q.id === el.dataset.id);
            el.hidden = !at;
            if (at) { el.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`; el.style.width = `${at.w}px`; el.style.height = `${at.h}px`; const mid = at.x + at.w / 2, room = el.dataset.world === "nest" ? 110 : 76; el.style.setProperty("--nudge", `${Math.max(room, Math.min(innerWidth - room, mid)) - mid}px`); }
          }
        });
        journey.current = j;
        if (start.current) j.begin(start.current);
        if (process.env.NODE_ENV === "development") (window as unknown as { journey: Journey }).journey = j;
        j.start().catch((e) => { console.warn("This browser cannot draw the worlds, showing the list instead.", e); setBroken(true); });
      } catch (e) {
        console.warn("This browser cannot draw the worlds, showing the list instead.", e);
        setBroken(true);
      }
    });
    return () => { dead = true; journey.current?.destroy(); };
  }, []);

  useEffect(() => { document.documentElement.dataset.world = s.world; }, [s.world]);
  useEffect(() => { const t = setTimeout(() => setDress(s.world), 180); return () => clearTimeout(t); }, [s.world]);
  useEffect(() => { sound().mix(menu ? "ring" : s.world); }, [menu, s.world]);
  useEffect(() => {
    const snd = sound(), hear = (snd.heard = () => setLoud(snd.live));
    snd.wake();
    hear();
    return () => { snd.heard = null; };
  }, []);
  useEffect(() => { if (journey.current) journey.current.calm = calm; document.documentElement.toggleAttribute("data-calm", calm); }, [calm]);

  const close = useCallback(() => {
    journey.current?.close();
    const back = opener.current;
    opener.current = null;
    requestAnimationFrame(() => back?.isConnected && !back.hidden && back.focus({ preventScroll: true }));
  }, []);
  useEffect(() => {
    if (!s.open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest(".card, .spot, .rack")) close(); };
    addEventListener("keydown", key);
    addEventListener("pointerdown", away);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", away); };
  }, [s.open, close]);

  // left and right walk between the objects of a world, or turn the pages
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, j = journey.current;
      if (!step || !j || !s.ready || e.altKey || e.metaKey || e.ctrlKey) return;
      if (s.stop === "book") { e.preventDefault(); book.current?.turn(step); return; }
      const mine = items.filter((p) => p.world === s.world), next = mine[mine.findIndex((p) => p.id === j.place) + step];
      if (!next) return;
      e.preventDefault();
      j.touch(next.id);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [s.world, s.stop, s.ready]);

  // the cursor belongs to the world you are in
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.documentElement.setAttribute("data-cursor", "");
    let hot: Element | null = null;
    const move = (e: PointerEvent) => {
      const c = cursor.current;
      if (c) { c.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`; c.style.opacity = "1"; }
      const at = (e.target as Element).closest?.("a, button") ?? null;
      if (at !== hot) { hot = at; c?.toggleAttribute("data-hot", !!at); if (at) sound().near(); }
    };
    const down = () => cursor.current?.setAttribute("data-down", ""), up = () => cursor.current?.removeAttribute("data-down");
    const out = () => { if (cursor.current) cursor.current.style.opacity = "0"; };
    addEventListener("pointermove", move);
    addEventListener("pointerdown", down);
    addEventListener("pointerup", up);
    document.documentElement.addEventListener("pointerleave", out);
    return () => { document.documentElement.removeAttribute("data-cursor"); removeEventListener("pointermove", move); removeEventListener("pointerdown", down); removeEventListener("pointerup", up); document.documentElement.removeEventListener("pointerleave", out); };
  }, []);

  const back = () => { if (ring) return; journey.current?.rest(); setMenu(true); setRing("back"); sound().rush(); };
  const enter = (w: WorldId) => { sound().press(); sound().rush(); if (s.open) journey.current?.close(); journey.current?.enter(w); };
  const touch = (id: string, el: HTMLElement) => { sound().press(); opener.current = el; journey.current?.touch(id); };
  const turn = useCallback(() => sound().page(), []);
  const open = items.find((p) => p.id === s.open), shown = open ?? held, here = items.filter((p) => p.world === s.world), pictures = s.world === "armoury", starry = seated && s.ready && !calm;
  // the names wake once we have sat down, so nothing is drawn for the first time while the picture moves
  if (seated !== (s.world === "camp" && (seated || s.stop === "camp"))) setSeated(!seated);

  if (open && open !== held) setHeld(open);

  return (
    <>
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      {broken && <div className="plain-note"><h1>{me.name}</h1><p>{me.line}</p><Link href="/work">View my work</Link></div>}

      <header className="nav" data-world={dress} data-melt={dress !== s.world || undefined}>
        <div className="brand">
          <button type="button" className="to-ring" onClick={back} aria-label="Back to the ring" title="Back to the ring"><Halo /></button>
          <button type="button" className="home" onClick={() => enter("west")} aria-label={`${me.name}, back to the start`}>{me.name.split(" ")[0]} <span>{me.name.split(" ")[1]}</span></button>
        </div>
        <nav aria-label="Worlds">
          <div className="line" ref={line} aria-hidden="true"><i /><b><Mark world={dress} /></b></div>
          <ul>
            {worlds.map((w) => (
              <li key={w.id}><button type="button" onClick={() => enter(w.id)} aria-current={s.world === w.id ? "true" : undefined}>{w.name}<small>{w.holds}</small></button></li>
            ))}
          </ul>
        </nav>
        <div className="tools">
          <Link href="/work" className="work-link" {...leave}>View my work</Link>
          <button type="button" className="contact" onClick={() => enter("camp")} aria-current={s.world === "camp" ? "true" : undefined}><Mark world="camp" />Contact</button>
          <button type="button" className="tool" aria-pressed={calm} aria-label="Calmer motion" title={calm ? "Full motion" : "Calmer motion"} onClick={() => { localStorage.setItem("calm", calm ? "0" : "1"); setCalm(!calm); }}><Calm on={calm} /></button>
          <button type="button" className="tool" data-sound="" aria-pressed={loud} aria-label="Sound" title={loud ? "Sound off" : "Sound on"} onClick={() => sound().toggle()}><Note on={loud} /></button>
        </div>
      </header>

      <main id="main">
        <div className="arrival" ref={title}>
          <h1 className="sr">{me.name}</h1>
          <p>{me.line}</p>
          <Link href="/work" className="plank" {...leave}>View my work</Link>
        </div>

        <Book ref={book} single={s.phone} onTurn={turn} />

        <div className="spots" ref={spots}>
          {items.map((p) => (
            <button key={p.id} type="button" hidden data-id={p.id} className="spot" data-world={p.world} data-near={s.stop === p.id || undefined}
              onClick={(e) => touch(p.id, e.currentTarget)} onPointerEnter={() => journey.current?.point(p.id)} onPointerLeave={() => journey.current?.point(null)}
              onFocus={() => journey.current?.point(p.id)} onBlur={() => journey.current?.point(null)} aria-expanded={s.open === p.id} aria-label={`${p.object}: ${p.name}`}>
              <span>{p.name}{p.world === "nest" && p.id !== "n4" && <small>{p.facts[1][1]}</small>}</span>
            </button>
          ))}
        </div>

        {here.length > 0 && (
          <div className="rack" ref={rack} data-pictures={pictures || undefined} role="group" aria-label={worlds.find((w) => w.id === s.world)?.holds} data-hide={!!s.open || (pictures && s.stop !== "room") || undefined}>
            {here.map((p) => (
              <button key={p.id} type="button" onClick={(e) => touch(p.id, e.currentTarget)} aria-current={(s.open ?? s.beside ?? s.stop) === p.id ? "true" : undefined} aria-label={`${p.object}: ${p.name}`} title={p.name}>
                {pictures
                  // eslint-disable-next-line @next/next/no-img-element -- a small, already sized picture
                  ? <><i><img src={`/plates/${p.id}.webp`} alt="" width={240} height={240} /></i><span>{p.name}</span></>
                  : <Mark world={s.world} />}
              </button>
            ))}
          </div>
        )}

        {shown && <Card key={shown.id} item={shown} closing={!open} onClose={() => { sound().press(); close(); }} onGone={() => setHeld(null)} />}

        <section className="camp" data-seated={seated || undefined} ref={camp} aria-labelledby="camp-title" style={{ visibility: "hidden" }}>
          <ul onPointerDown={() => sound().press()}>
            <li><a href={`mailto:${me.email}`}><Constellation name="Email" live={starry} /></a></li>
            <li><a href={me.linkedin}><Constellation name="LinkedIn" live={starry} /></a></li>
            <li><a href={me.github}><Constellation name="GitHub" live={starry} /></a></li>
            <li><a href={me.resume}><Constellation name="Resume" live={starry} /></a></li>
            <li><Link href="/work" {...leave}><Constellation name="View my work" rows={s.phone ? "View my/work" : undefined} live={starry} /></Link></li>
          </ul>
        </section>
        <footer className="credits" ref={foot}><h2 id="camp-title">Thank you for riding along</h2>{credits}</footer>

        {/* the scroll itself, with the same story for anyone who cannot see it */}
        <div className="road" style={{ height: `${(LENGTH + 1) * 100}vh` }}>
          {worlds.map((w) => (
            <section key={w.id} className="sr" aria-label={w.name}>
              <h2>{w.holds}: {w.name}</h2>
              <ul>{w.id === "west" ? about.map((c) => <li key={c.name}>{c.name}. {c.line}</li>) : items.filter((p) => p.world === w.id).map((p) => <li key={p.id}>{p.name}. {p.line}</li>)}</ul>
            </section>
          ))}
        </div>
      </main>

      <div className="wait" data-on={(s.ready && s.waiting) || undefined} role="status">{s.ready && s.waiting ? "Nearly there" : ""}</div>
      {ring && (
        <Loader key={ring} back={ring === "back"} load={broken ? 1 : s.progress} calm={calm} loud={loud} onNear={() => sound().near()} onSound={() => sound().toggle()}
          onPick={(w) => { sound().press(); if (journey.current) journey.current.begin(w); else { start.current = w; setS((q) => ({ ...q, world: w })); } }}
          onUp={() => up.current?.()} onOpen={() => { setMenu(false); if (journey.current) journey.current.free = journey.current.seen = true; }}
          onShut={() => { if (journey.current) journey.current.seen = false; }} onGone={() => setRing(null)} />
      )}
      <div className="cursor" ref={cursor} aria-hidden="true"><Mark world={s.world} /><i /></div>
      {leaving && <div className="nightfall" />}
      <noscript><style>{".loader{display:none}"}</style><div className="plain-note"><p>{me.line}</p><a href="/work">View my work</a></div></noscript>
    </>
  );
}
