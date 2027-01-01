"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { sound } from "@/journey/sound";
import { me, projects, workCredits } from "@/lib/content";
import { MageCursor } from "./Cursor";
import { Calm, Note } from "./marks";

const STILL = 14; // the party under the meteors, for anyone who wants the page to hold still

/** A spell circle, drawn fresh for each project: seven points, then eight, then nine. Its middle is left clear as a window onto the scene. */
function Seal({ n }: { n: number }) {
  const at = (i: number, r: number) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r].map((v) => v.toFixed(2)); };
  const all = Array.from({ length: n }, (_, i) => i);
  const petal = (i: number) => `M${at(i - 0.5, 80)}Q${at(i - 0.26, 93)} ${at(i, 94)}Q${at(i + 0.26, 93)} ${at(i + 0.5, 80)}`;
  return (
    <svg className="seal" viewBox="-110 -110 220 220" aria-hidden="true">
      <circle r="106" pathLength="1" /><circle r="102.5" pathLength="1" /><circle r="80" pathLength="1" className="rim" />
      <path pathLength="1" d={all.map(petal).join("")} />
      <path pathLength="1" className="faint" d={all.map((i) => `M${at(i, 80)}L${at(i + 2, 80)}`).join("")} />
      <path pathLength="1" d={all.map((i) => `M${at(i + 0.5, 88)}m-4 0a4 4 0 108 0a4 4 0 10-8 0`).join("")} />
      <path pathLength="1" className="faint" d={Array.from({ length: n * 12 }, (_, i) => `M${at(i / 12, 102.5)}L${at(i / 12, i % 6 ? 104.4 : 106)}`).join("")} />
      {all.map((i) => <path key={i} className="gem" d="M0-4L2.6 0L0 4L-2.6 0Z" transform={`translate(${at(i, 98).join(" ")}) rotate(${(i / n) * 360})`} />)}
    </svg>
  );
}

const Flourish = () => (
  <svg className="flourish" viewBox="0 0 400 24" aria-hidden="true">
    {[1, -1].map((s) => (
      <g key={s} transform={`translate(200 12) scale(${s} 1)`}>
        <path pathLength="1" d="M12 0H150C172 0 184-9 176-10.500C169-11.500 167-3 176-.5C184 1.500 192 .5 199-3" />
        <path pathLength="1" d="M16 0C24-7 34-8 42 0C34 8 24 7 16 0M150 0C160 1 168 5 166 9" />
      </g>
    ))}
    <path className="gem" d="M200 4L206 12L200 20L194 12Z" />
  </svg>
);

export default function Grimoire() {
  const film = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState<string | null>(projects[0].id);
  const [last, setLast] = useState(0);
  const [calm, setCalm] = useState(false);
  const [loud, setLoud] = useState(false);
  const [lit, setLit] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- kept in the browser, so it is only known here
  useEffect(() => { setCalm(localStorage.getItem("calm") === "1"); }, []);
  useEffect(() => {
    const snd = sound(), hear = (snd.heard = () => setLoud(snd.live));
    snd.mix("work");
    snd.wake();
    hear();
    return () => { snd.heard = null; };
  }, []);
  useEffect(() => {
    const v = film.current!;
    if (v.readyState >= 2) setLit(true);
    if (calm) { v.pause(); v.currentTime = STILL; } else v.play().catch(() => {});
  }, [calm]);

  return (
    <div className="mage" data-lit={lit || undefined} data-calm={calm || undefined}>
      <video ref={film} src="/work/frieren.mp4" poster="/work/frieren.webp" width="1920" height="1080" muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1} onLoadedData={() => setLit(true)} />
      <div className="veil" />
      <header>
        <Link href="/">{me.name}</Link>
        <div>
          <button type="button" aria-pressed={calm} aria-label="Calmer motion" title="Calmer motion" onClick={() => { localStorage.setItem("calm", calm ? "0" : "1"); setCalm(!calm); }}><Calm on={calm} /></button>
          <button type="button" data-sound="" aria-pressed={loud} aria-label="Sound" title={loud ? "Sound off" : "Sound on"} onClick={() => sound().toggle()}><Note on={loud} /></button>
        </div>
      </header>
      <main>
        <h1>Work</h1>
        <Flourish />
        <ul>
          {projects.map((p, i) => {
            const on = open === p.id;
            return (
              <li key={p.id} data-open={on || undefined}>
                <h2>
                  <button type="button" aria-expanded={on} aria-controls={`about-${p.id}`} onClick={() => { setOpen(on ? null : p.id); setLast(i); }}>
                    <i aria-hidden="true" /><span>{p.name}</span>
                    <small>{p.facts.find(([k]) => k === "Year")?.[1]}</small>
                  </button>
                </h2>
                <div className="page" id={`about-${p.id}`} inert={!on}>
                  <div>
                    <p>{p.line}</p>
                    <dl>{[...(p.story ?? []), ...p.facts.filter(([k]) => k === "Tools")].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                    {p.href && <a href={p.href}>See it on GitHub</a>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </main>
      <div className="window"><Seal key={last} n={7 + last} /></div>
      <footer>
        <ul>
          <li><a href={`mailto:${me.email}`}>Email</a></li>
          <li><a href={me.linkedin}>LinkedIn</a></li>
          <li><a href={me.github}>GitHub</a></li>
          <li><a href={me.resume}>Resume</a></li>
          <li><Link href="/">Explore the interactive version</Link></li>
        </ul>
        <p>{workCredits}</p>
      </footer>
      <MageCursor calm={calm} />
    </div>
  );
}
