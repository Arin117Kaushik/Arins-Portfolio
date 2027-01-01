// One song per place, handed over as you travel, shared by every page. The small touches (a press, a page, the fire)
// are made here with oscillators and noise.
import type { WorldId } from "@/lib/content";

export type Place = WorldId | "ring" | "work";
const SONGS: Place[] = ["ring", "west", "city", "armoury", "nest", "camp", "work"];
/** A moment of nothing: tells whether this browser lets a page make sound yet, without fetching anything. */
const HUSH = `data:audio/wav;base64,UklGRuwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YcgAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==`;

/** How loud everything is, 0 to 1. */
const LEVEL = 0.32;
/** Runs in the page itself, before the rest of the site has loaded: the first song starts at once where the browser
 * allows it, and is already here for the first press where it does not. */
export const OPENING = `if(localStorage.getItem("sound")!=="0"){const a=window.song=new Audio("/music/"+(location.pathname.startsWith("/work")?"work":"ring")+".m4a");a.loop=true;a.preload="auto";a.volume=${LEVEL};a.play().catch(()=>{})}`;

export class Sound {
  /** What the visitor wants. On, unless they turned it off here before. */
  on = localStorage.getItem("sound") !== "0";
  /** Called whenever `live` may have changed. */
  heard: (() => void) | null = null;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private veil!: BiquadFilterNode; // over the songs only: closed while time is slow
  private pull = 0;
  private songs = {} as Record<Place, { el: HTMLAudioElement; gain: GainNode; rest: number }>;
  private noise!: AudioBuffer;
  private place: Place = "ring";
  private first = (window as unknown as { song?: HTMLAudioElement }).song;

  constructor() {
    // a browser keeps a page silent until its visitor has pressed something: the first press anywhere starts the song
    const press = (e: Event) => { if (!(e.target as Element).closest?.("[data-sound]")) this.wake(); };
    for (const k of ["pointerdown", "pointerup", "click", "keydown"]) addEventListener(k, press, { capture: true, passive: true });
    document.addEventListener("visibilitychange", () => { if (!this.ctx) return; if (document.hidden) void this.ctx.suspend(); else if (this.on) void this.ctx.resume(); });
    setInterval(() => this.fire(), 420);
    if (this.on) (this.first ?? new Audio(HUSH)).play().then(() => this.wake(true), () => {});
  }

  /** Whether anything can really be heard. */
  get live() { return this.on && this.ctx?.state === "running"; }

  /** Starts the song, if it is wanted and the browser allows it. */
  wake(allowed = navigator.userActivation?.hasBeenActive ?? true) {
    if (!allowed || !this.on || this.live) return;
    if (!this.ctx) this.build();
    void this.ctx!.resume();
    this.play();
  }
  toggle() {
    this.on = !this.live;
    localStorage.setItem("sound", this.on ? "1" : "0");
    if (this.on) { this.wake(); this.press(); }
    if (this.ctx) { this.master.gain.setTargetAtTime(this.on ? LEVEL : 0, this.ctx.currentTime, 0.25); this.play(); }
    this.heard?.();
  }

  private build() {
    const c = (this.ctx = new AudioContext());
    c.onstatechange = () => this.heard?.();
    this.master = c.createGain();
    this.master.gain.value = LEVEL;
    this.master.connect(c.destination);
    this.veil = c.createBiquadFilter();
    this.veil.type = "lowpass"; this.veil.frequency.value = 20000; this.veil.Q.value = 0.6;
    this.veil.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0, b = 0; i < d.length; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6; }
    for (const w of SONGS) {
      const first = this.first?.src.endsWith(`/${w}.m4a`), el = first ? this.first! : new Audio(HUSH), gain = c.createGain();
      gain.gain.value = first ? 1 : 0;
      gain.connect(this.veil);
      const join = () => { c.createMediaElementSource(el).connect(gain); el.volume = 1; };
      if (first) void c.resume().then(join); else join(); // the first song plays by itself until the mixer is awake: joined earlier, it would wait for it
      this.songs[w] = { el, gain, rest: 0 };
      void el.play().catch(() => {}); // phones only let a song start later if it was first touched by this very press
    }
  }

  mix(place: Place) {
    if (place === this.place) return;
    this.place = place;
    if (this.ctx) this.play();
  }
  /** Starts the song of this place. The one before it plays on until the new one can really be heard. */
  private play() {
    const w = this.place, s = this.songs[w];
    if (!this.on) return this.fade(null);
    clearTimeout(s.rest);
    if (!s.el.loop) { s.el.src = `/music/${w}.m4a`; s.el.loop = true; }
    s.el.play().then(() => this.fade(w), (e) => { if (e.name !== "AbortError") { console.warn(`The song of ${w} could not start.`, e); this.fade(w); } });
  }
  private fade(to: Place | null) {
    if (to && (to !== this.place || !this.on)) return; // already somewhere else
    const t = this.ctx!.currentTime;
    for (const w of SONGS) {
      const s = this.songs[w], here = w === to;
      clearTimeout(s.rest);
      s.gain.gain.setTargetAtTime(here ? (w === "camp" ? 0.75 : 1) : 0, t, here ? 0.35 : 0.8);
      if (!here) s.rest = window.setTimeout(() => s.el.pause(), 5000);
    }
  }

  private ping(freq: number, len: number, level: number, type: OscillatorType = "sine", to = freq, at = 0) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + len + 0.05);
  }
  private hiss(freq: number, len: number, level: number, to = freq, q = 1, at = 0) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + len * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random() * 3); s.stop(t + len + 0.05);
  }
  /** Logs settling at the camp. */
  private fire() { if (this.place === "camp") for (let i = 0; i < 3; i++) this.hiss(1400 + Math.random() * 3600, 0.03, 1.6 * Math.random(), 900, 2, Math.random() * 0.4); }

  near() { const w = this.place; if (w === "ring") this.ping(196, 0.3, 0.07, "sine", 294); else if (w === "west") this.ping(170, 0.07, 0.2, "triangle", 120); else if (w === "city") this.hiss(3400, 0.03, 1.1, 2200, 3); else if (w === "armoury") this.ping(660, 0.35, 0.08, "triangle", 655); else this.ping(880, 0.7, 0.05); }
  press() { const w = this.place; if (w === "ring") { this.ping(98, 1.1, 0.3, "sine", 196); this.hiss(240, 1.2, 1.1, 1900, 0.7); } else if (w === "west") { this.ping(130, 0.13, 0.35, "triangle", 70); this.hiss(900, 0.08, 0.9, 500); } else if (w === "city") { this.ping(150, 0.09, 0.3, "sine", 62); this.hiss(2600, 0.045, 1.6, 900, 2); } else if (w === "armoury") { for (const [i, f] of [440, 554.4, 659.3].entries()) this.ping(f, 0.9, 0.08, "triangle", f, i * 0.07); } else for (const [i, f] of [587.3, 880].entries()) this.ping(f, 1.4, 0.07, "sine", f, i * 0.12); }
  /** Time slows: the song sinks and is heard as if from under water. Then it all winds back up. */
  slow(on: boolean) {
    const s = this.songs.city;
    if (!this.ctx || !s) return;
    const to = on ? 0.58 : 1, from = s.el.playbackRate, t0 = performance.now(), len = on ? 620 : 380;
    if (from === to) return;
    clearInterval(this.pull);
    s.el.preservesPitch = false; // the pitch has to fall with it
    this.pull = window.setInterval(() => { const k = Math.min(1, (performance.now() - t0) / len); s.el.playbackRate = from + (to - from) * k * (2 - k); if (k === 1) clearInterval(this.pull); }, 16);
    this.veil.frequency.cancelScheduledValues(this.ctx.currentTime);
    this.veil.frequency.setTargetAtTime(on ? 620 : 20000, this.ctx.currentTime, on ? 0.16 : 0.1);
    if (on) { this.hiss(420, 0.3, 0.8, 3200, 0.8); this.ping(118, 1.5, 0.24, "sine", 34, 0.06); this.hiss(1500, 1.1, 0.7, 130, 0.9, 0.2); }
    else { this.ping(44, 0.34, 0.18, "sine", 128); this.hiss(260, 0.36, 0.8, 3000, 0.9); }
  }
  page() { this.hiss(1300, 0.36, 1.8, 3600, 0.7); this.hiss(520, 0.1, 1.2, 300, 1, 0.3); }
  rush() { this.hiss(260, 0.85, 1.8, 1500, 0.8); }
}

let one: Sound | undefined;
/** The same player on every page, so a song can carry on from one to the next. */
export const sound = () => (one ??= new Sound());
