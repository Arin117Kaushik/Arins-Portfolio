"use client";

import { useImperativeHandle, useRef, useState, type PointerEvent as Press, type Ref } from "react";
import { about, me, type Chapter as Words } from "@/lib/content";
import { Mark } from "./marks";

const STRIPS = 7;
const roman = ["I", "II", "III"];
export type BookHandle = { frame: (up: number, dt: number, mouse: [number, number]) => void; turn: (step: number) => void };

function Cover() {
  return (
    <div className="cover">
      <div className="cover-rule">
        <Mark world="west" />
        <h3>{me.name}</h3>
        <p>In three chapters</p>
      </div>
    </div>
  );
}
function Plate({ i }: { i: number }) {
  return (
    <div className="paper plate">
      {/* eslint-disable-next-line @next/next/no-img-element -- repeated across the page's folds, already sized */}
      <img src={`/plates/plate-${i + 1}.webp`} width={600} height={760} alt="" loading="lazy" decoding="async" draggable={false} />
      <span>Plate {roman[i]}</span>
    </div>
  );
}
function Page({ c, i }: { c: Words; i: number }) {
  return (
    <div className="paper chapter">
      <p className="chapter-no">Chapter {roman[i]}</p>
      <h3>{c.name}</h3>
      <hr />
      <p className="chapter-line">{c.line}</p>
      <dl data-figures={c.name === "Results" || undefined}>{c.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </div>
  );
}
const Whole = ({ i }: { i: number }) => (<div className="whole"><Plate i={i} /><Page c={about[i]} i={i} /></div>);

/** A page cut into upright strips that hinge on each other, so it bends as it turns. */
function Leaf({ front, back }: { front: React.ReactNode; back: React.ReactNode }) {
  const strip = (k: number): React.ReactNode =>
    k < STRIPS && (
      <div className="strip" style={{ "--k": k } as React.CSSProperties}>
        <div className="face front"><div className="slice">{front}</div><i /></div>
        <div className="face back"><div className="slice">{back}</div><i /></div>
        {strip(k + 1)}
      </div>
    );
  return <div className="leaf">{strip(0)}</div>;
}

/** The book on the street. Leaf 0 is the cover; leaf n turned means chapter n + 1 lies open. */
export function Book({ ref, single, onTurn }: { ref: Ref<BookHandle>; single: boolean; onTurn: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const m = useRef({ page: 0, t: [0, 0, 0], v: [0, 0, 0], hover: 0, drag: null as null | { leaf: number; x0: number; to: number; moved: boolean; last: number; dir: number }, up: false });

  const open = (n: number) => {
    const to = Math.min(2, Math.max(0, n));
    if (to === m.current.page) return;
    m.current.page = to;
    m.current.hover = 0;
    setPage(to);
    onTurn();
  };

  useImperativeHandle(ref, () => ({
    turn: (step) => open(m.current.page + step),
    frame(up, dt, mouse) {
      const el = root.current, b = m.current;
      if (!el) return;
      if (up > 0 !== b.up || !el.style.visibility) {
        b.up = up > 0;
        el.style.visibility = b.up ? "visible" : "hidden";
        el.inert = !b.up;
        if (!b.up) { b.t = [0, 0, 0]; b.v = [0, 0, 0]; b.drag = null; }
      }
      if (!b.up) return;
      const leaves = el.querySelectorAll<HTMLElement>(".leaf"), t = b.t;
      for (let i = 0; i < 3; i++) {
        let to = i === 0 ? (up > 0.45 ? 1 : 0) : i <= b.page ? 1 : 0;
        const held = b.drag?.leaf === i;
        // one leaf after another, never two passing through each other
        if (!held && to > t[i] && i > 0 && t[i - 1] < 0.55) to = t[i];
        if (!held && to < t[i] && i < 2 && t[i + 1] > 0.45) to = t[i];
        if (held) to = b.drag!.to;
        else if (b.hover > 0 && i === b.page + 1) to = 0.05; // the page under the pointer lifts a little
        else if (b.hover < 0 && i === b.page && i > 0) to = 0.95;
        const k = held ? 420 : 46, c = 2 * Math.sqrt(k); // a critically damped spring, so it can be caught mid turn
        for (let s = 0; s < 4; s++) { const h = dt / 4; b.v[i] += (k * (to - t[i]) - c * b.v[i]) * h; t[i] += b.v[i] * h; }
        if (Math.abs(to - t[i]) < 0.0004 && Math.abs(b.v[i]) < 0.002) { t[i] = to; b.v[i] = 0; }
        t[i] = Math.min(1, Math.max(0, t[i]));
        const arch = Math.sin(t[i] * Math.PI), bend = i === 0 ? 0 : arch * 13 * Math.max(-1, Math.min(1, held ? b.drag!.dir : b.v[i] * 1.6 || (t[i] < 0.5 ? 1 : -1)));
        leaves[i].style.setProperty("--turn", `${-180 * t[i] + (bend * (STRIPS - 1)) / 2}deg`);
        leaves[i].style.setProperty("--bend", `${-bend}deg`);
        leaves[i].style.setProperty("--shade", `${arch}`);
        leaves[i].style.zIndex = `${t[i] > 0.5 ? i : 10 - i}`;
        leaves[i].style.transform = `translateZ(${(t[i] > 0.5 ? i : 3 - i) * 0.6}px)`;
      }
      el.style.setProperty("--open", `${t[0]}`);
      el.style.transform = `translate3d(0, ${(1 - up) * 108}vh, 0) rotateX(${11 - mouse[1] * 3 + (1 - up) * 26}deg) rotateY(${mouse[0] * 4}deg) rotateZ(${(1 - up) * -6}deg)`;
    },
  }));

  /** How far round a page is when its edge is under the pointer. */
  const angle = (x: number) => {
    const r = root.current!.querySelector(".base")!.getBoundingClientRect(); // the right-hand page: its left edge is the spine
    return Math.acos(Math.max(-1, Math.min(1, (x - r.left) / r.width))) / Math.PI;
  };
  const down = (e: Press<HTMLButtonElement>, step: number) => {
    const b = m.current, leaf = step > 0 ? b.page + 1 : b.page;
    if (e.button !== 0 || b.drag || leaf < 1 || leaf > 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    b.drag = { leaf, x0: e.clientX, to: b.t[leaf], moved: false, last: e.clientX, dir: step };
  };
  const move = (e: Press) => {
    const g = m.current.drag;
    if (!g) return;
    if (!g.moved && Math.abs(e.clientX - g.x0) < 6) return;
    if (!g.moved) onTurn();
    g.moved = true;
    if (e.clientX !== g.last) g.dir = Math.sign(g.last - e.clientX);
    g.last = e.clientX;
    g.to = Math.min(0.995, Math.max(0.005, angle(e.clientX)));
  };
  const up = (step: number) => {
    const b = m.current, g = b.drag;
    if (!g) return;
    b.drag = null;
    if (!g.moved) return open(b.page + step);
    // let go: it falls the way it was going
    const over = g.to + g.dir * 0.22 > 0.5, to = over ? g.leaf : g.leaf - 1;
    b.page = to;
    setPage(to);
  };
  const half = (step: number) => {
    const to = page + step, there = to >= 0 && to <= 2;
    return (
      <button type="button" className={`half ${step > 0 ? "next" : "prev"}`} disabled={!there} tabIndex={-1} aria-label={there ? `Turn to ${about[to].name}` : "No more pages"}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") m.current.hover = step; }} onPointerLeave={() => { m.current.hover = 0; }}
        onPointerDown={(e) => down(e, step)} onPointerMove={move} onPointerUp={() => up(step)} onPointerCancel={() => { m.current.drag = null; }}
        onClick={(e) => { if (e.detail === 0) open(to); }} />
    );
  };

  return (
    <div className="book-stage" data-single={single}>
      <div className="book" ref={root} data-chapter={page} role="group" aria-label="About me, a book in three chapters">
        <div className="book-shadow" />
        <div className="tabs">
          {about.map((c, i) => <button type="button" key={c.name} onClick={() => open(i)} aria-pressed={page === i}>{c.name}</button>)}
        </div>
        <div className="boards" />
        <div aria-hidden="true" className="base">{single ? <Whole i={2} /> : <Page c={about[2]} i={2} />}</div>
        <div aria-hidden="true">
          <Leaf front={<Cover />} back={single ? <div className="paper" /> : <Plate i={0} />} />
          <Leaf front={single ? <Whole i={0} /> : <Page c={about[0]} i={0} />} back={single ? <div className="paper" /> : <Plate i={1} />} />
          <Leaf front={single ? <Whole i={1} /> : <Page c={about[1]} i={1} />} back={single ? <div className="paper" /> : <Plate i={2} />} />
        </div>
        {half(-1)}
        {half(1)}
        <div className="sr" aria-live="polite"><Page c={about[page]} i={page} /></div>
      </div>
    </div>
  );
}
