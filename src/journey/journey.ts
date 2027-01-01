import type { Places } from "./camp";
import { items, me, projects, type WorldId } from "@/lib/content";
import { door, glow, lettering, pixel, type Fonts } from "./art";
import films from "./films.json";
import { FPS, Player, type Film } from "./player";
import { Stage, type Picture, type Quad, type SceneLook, type View } from "./stage";
import { LENGTH, SEC, clamp01, entrance, lerp, nearestStop, nextStop, onQuad, pace, seconds, settled, smooth, spans, stop, stopAt, through, worldAt } from "./timeline";

type Clip = "west" | "city" | "glitch" | "armoury" | "nest" | "room";
const ORDER: Clip[] = ["west", "city", "glitch", "armoury", "nest"];
/** What each world needs ready, most urgent first. */
const BESIDE: Record<Clip, Clip[]> = { west: ["city"], city: ["glitch", "armoury", "west"], glitch: [], armoury: ["nest", "glitch", "city"], nest: ["armoury"], room: [] };
const FILMS = films as Record<Clip, Film & { pw: number }>;

export type Spot = { id: string; x: number; y: number; w: number; h: number };
export type State = { ready: boolean; progress: number; world: WorldId; stop: string | null; open: string | null; beside: string | null; waiting: boolean; phone: boolean };
export type Frame = { p: number; speed: number; spots: Spot[]; book: number; mouse: [number, number]; camp: number; places: Places; title: number; veil: number };

// Where he stands in the armoury recording, in seconds: the room, then beside each weapon.
const ROOM: [number, number] = [0.05, 1.1];
const STAND: [number, number][] = [[2.95, 6.4], [7.5, 9.1], [10.1, 11.5], [12.5, 14.1], [15.2, 17.1], [19.9, 22.8]];
// A phone sees a quarter of the room at a time, so there the room is a recording of its own, uncropped (the same second,
// there and back). On arrival the camera glides from the first three weapons to the last three and home again; a finger takes over.
const HOME = 432, FAR = 1145, GLIDE = [1.3, 4.7, 5.6, 9];
// The walk back, from the rail gun to the sword. It is a recording of its own, added to the end of the first.
const BACK_AT = 23, BACK: [number, number][] = ([[10.35, 12.6], [7.95, 9.8], [5.8, 7.3], [3.15, 5.1], [0.6, 2.5], [0, 0.2]] as [number, number][]).map(([a, b]) => [a + BACK_AT, b + BACK_AT]);
// The weapons as seen from the room and from each of those places, on the way there and on the way back.
const CAM = [[-68, -224], [398, -164], [164, -83], [0, 0], [-166, -47], [-326, -131], [-556, -238]];
const CAM_BACK = [CAM[0], [432, -161], [284, -87], [92, 13], [-176, -43], [-393, -154], [-561, -240]];
const WEAPONS = [[339, 587], [501, 478], [674, 428], [1043, 483], [1223, 545], [1369, 654]];
const FLAME: [number, number] = [1608, 86]; // the green brazier, from the room
const WEST_SUN: [number, number] = [800, 250]; // over the barn, where the street ends
const KNIGHT: [number, number] = [768, 590]; // the light he stands in when Hallownest opens

/** `sun` is where the travelling light sits on the board's own drawing, `tint` the colour it takes there. */
type Board = { id: string; quad: Quad; phone: Quad; vp: [number, number]; sun: [number, number]; tint: RGB };
type RGB = [number, number, number];
/** The one light that goes through every world. In screen pixels; `square` is 1 where it is the last pixel of the crash. */
type Lamp = { x: number; y: number; r: number; power: number; tint: RGB; square: number };
const SUN: RGB = [1, 0.8, 0.48], RED: RGB = [1, 0.2, 0.15], GREEN: RGB = [0.5, 1, 0.25], PALE: RGB = [0.72, 0.86, 1], FIRE: RGB = [1, 0.55, 0.2];
const blend = (a: RGB, b: RGB, t: number) => a.map((v, i) => lerp(v, b[i], t)) as RGB;
/** What a poster leaves behind when time slows, nearest first. */
const GHOSTS: RGB[] = [[0.1, 0.95, 0.72], [0.05, 0.68, 0.78], [0.1, 0.34, 0.8]];
const BOARDS: Board[] = [
  { id: "c1", sun: [0.436, 0.82], tint: [1, 0.7, 0.16], vp: [755, 414], quad: [902, 162, 1432, 83, 1432, 437, 902, 392], phone: [593, 139, 917, 103, 917, 325, 593, 308] },
  { id: "c2", sun: [0.865, 0.86], tint: [1, 0.7, 0.16], vp: [755, 414], quad: [78, 108, 579, 177, 579, 419, 78, 464], phone: [579, 106, 911, 139, 911, 338, 579, 364] },
  { id: "c3", sun: [0.855, 0.745], tint: [1, 0.7, 0.16], vp: [755, 414], quad: [902, 162, 1432, 83, 1432, 437, 902, 392], phone: [593, 139, 917, 103, 917, 325, 593, 308] },
];
// Hallownest's objects: where each stands when we stop beside it, and its size.
const THINGS: { id: string; sec: number; x: number; y: number; rx: number; ry: number }[] = [
  { id: "n1", sec: SEC.n1, x: 429, y: 400, rx: 250, ry: 200 },
  { id: "n2", sec: SEC.n2, x: 825, y: 180, rx: 160, ry: 130 },
  { id: "n3", sec: SEC.n3, x: 1290, y: 560, rx: 130, ry: 150 },
  { id: "n4", sec: SEC.n4, x: 767, y: 600, rx: 130, ry: 100 },
];

const box = (x: number, y: number, w: number, h: number): Quad => [x, y, x + w, y, x + w, y + h, x, y + h];
const about = (q: Quad, [vx, vy]: [number, number], s: number) => q.map((v, i) => (i % 2 ? vy + (v - vy) * s : vx + (v - vx) * s)) as Quad;
const outBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

export class Journey {
  readonly stage: Stage;
  p = 0;
  calm = false;
  /** Opened by the ring; until then the scene waits behind it. */
  free = false;
  /** Whether anybody can see the canvas. */
  seen = false;
  /** Set by hand to hold the journey at a position, to look at a moment between two stops. */
  hold: number | null = null;
  frame: Frame = { p: 0, speed: 0, spots: [], book: 0, mouse: [0, 0], camp: 0, places: null, title: 1, veil: 1 };
  private v = 0; // screens a second
  private goal: { at: number; then?: () => void } | null = null;
  private going = 0; // seconds since we set off
  private landed = 1; // seconds since the last jump ended
  private cut: { to: number; t: number; done: boolean; then?: () => void } | null = null;
  private lamp: Lamp & { vx: number; vy: number; loose: number } | null = null; // `loose` is 1 while it flies free, 0 when it belongs to the scene
  private at: Record<string, [number, number]> = {}; // where the scenes last had the things the light goes to
  private players: Partial<Record<Clip, Player>> = {};
  private stills: Partial<Record<Clip, WebGLTexture>> = {};
  private asked = new Set<Clip>();
  private art: Record<string, WebGLTexture> = {};
  private kind: "h264" | "phone" | "still" = "still";
  private phone = false;
  private raf = 0;
  private last = 0;
  private put = 0; // where we last left the page's own scroll
  private pointer: [number, number] = [0, 0];
  private touched = 0;
  private hotFor: Record<string, number> = {};
  private hover: string | null = null;
  private drive = 0; // seconds into the walk, which never stops while we are in the city
  private slow = 0; // how far time has slowed, 0 to 1: a project is open
  private room = { sec: ROOM[0], at: -1, to: -1, back: false, side: 0, then: undefined as (() => void) | undefined };
  private look = { x: HOME, v: 0, t: 0, held: false, at: HOME }; // a phone looking around the room: where to, and where the picture really is
  private seat = 0; // seconds into sitting on the bench
  private fades: Partial<Record<Clip, { tex: WebGLTexture; left: number; t: number; d: number; want: number; from?: number }>> = {};
  private born = 0; // seconds since the title appeared
  private state: State = { ready: false, progress: 0, world: "west", stop: null, open: null, beside: null, waiting: false, phone: false };
  private end = new AbortController();

  constructor(private canvas: HTMLCanvasElement, private fonts: Fonts, private emit: (s: State) => void, private onFrame: (f: Frame) => void) {
    this.stage = new Stage(canvas);
  }

  async start() {
    const signal = this.end.signal;
    this.phone = innerWidth / innerHeight < 0.8;
    this.set({ phone: this.phone });
    addEventListener("resize", () => { this.size(); this.sync(); }, { signal });
    addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; this.touched = performance.now(); }, { signal, passive: true });
    // a phone tilts instead (where the browser allows it without asking)
    let level: [number, number] | null = null;
    addEventListener("deviceorientation", (e) => {
      if (e.gamma === null || e.beta === null) return;
      level ??= [e.gamma, e.beta];
      level = [lerp(level[0], e.gamma, 0.01), lerp(level[1], e.beta, 0.01)];
      this.pointer = [Math.max(-1, Math.min(1, (e.gamma - level[0]) / 18)), Math.max(-1, Math.min(1, (e.beta - level[1]) / 18))];
      this.touched = performance.now();
    }, { signal, passive: true });
    this.listen(signal);
    this.size();
    this.p = nearestStop(Math.min(LENGTH, Math.max(0, scrollY / innerHeight))).at;
    this.sync();

    this.kind = await this.pick();
    if (signal.aborted) return;
    this.need(this.clipAt(this.p));
    await Promise.all([this.stage.prepare(), ...Object.values(this.fonts).map((f) => document.fonts.load(`60px ${f}`).catch(() => null))]);
    if (worldAt(this.p) === "camp") { this.stage.camp.load(this.stage.w, this.stage.h); await this.stage.lit; }
    if (signal.aborted) return;
    this.paint();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  destroy() {
    this.end.abort();
    cancelAnimationFrame(this.raf);
    for (const p of Object.values(this.players)) p?.free();
  }

  // ---------------------------------------------------------------- scrolling: one gesture, one scene

  private wheel = { at: 0, size: 0, sum: 0, locked: 0 };
  private push = 0; // how hard the visitor is scrolling, 0 to 1

  private listen(signal: AbortSignal) {
    const free = (e: Event) => { const c = (e.target as Element).closest?.(".card, .inner"); return !!c && c.scrollHeight > c.clientHeight + 2; };
    addEventListener("wheel", (e) => {
      if (e.ctrlKey || free(e)) return;
      e.preventDefault();
      const now = performance.now(), w = this.wheel, d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY, size = Math.abs(d);
      // a trackpad keeps sending small deltas long after the fingers left: only a pause or a clear new push is a new gesture
      const fresh = now - w.at > 140 || Math.sign(d) !== Math.sign(w.sum) || size > w.size * 1.7 + 10;
      if (fresh) w.sum = 0;
      w.at = now;
      w.size = fresh ? size : lerp(w.size, size, 0.4);
      w.sum += d;
      this.push = Math.min(1, this.push + size / 900);
      if (!fresh && now < w.locked) return;
      if (Math.abs(w.sum) >= 24) this.go(Math.sign(w.sum), fresh);
    }, { signal, passive: false });

    let y0 = 0, x0 = 0, used = true, last = 0;
    addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; used = e.touches.length > 1; if (this.roaming) { this.look.t = Infinity; this.look.v = 0; } }, { signal, passive: true });
    for (const over of ["touchend", "touchcancel"]) addEventListener(over, () => { this.look.held = false; if (performance.now() - last > 80) this.look.v = 0; }, { signal, passive: true });
    addEventListener("touchmove", (e) => {
      if (e.touches.length > 1) return;
      const d = y0 - e.touches[0].clientY, side = x0 - e.touches[0].clientX, l = this.look;
      if (l.held) { // the room follows the finger, and glides on when it lets go
        if (e.cancelable) e.preventDefault();
        const by = (side * this.stage.w) / innerWidth / this.scale, now = performance.now();
        l.x += by;
        l.v = lerp(l.v, by / Math.max(0.004, (now - last) / 1000), 0.4);
        x0 = e.touches[0].clientX;
        last = now;
        return;
      }
      if (!used && this.phone && this.state.world === "armoury" && Math.abs(side) > Math.abs(d)) {
        if (this.roaming && Math.abs(side) > 8) { used = l.held = true; last = performance.now(); x0 = e.touches[0].clientX; } // a look around
        else if (this.room.at >= 0 && this.room.to < 0 && Math.abs(side) > 40) { used = true; const n = this.room.at + Math.sign(side); if (WEAPONS[n]) this.touch(`a${n + 1}`); } // on to the next weapon
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (free(e)) return;
      if (e.cancelable) e.preventDefault();
      if (used || Math.abs(d) < 26 || Math.abs(d) < Math.abs(side)) return;
      used = true;
      this.go(Math.sign(d), true);
    }, { signal, passive: false });

    addEventListener("keydown", (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || (e.target as Element).closest?.(".card, .inner") && free(e)) return;
      const onButton = e.key === " " && (e.target as Element).closest?.("a, button");
      const dir = ["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey && !onButton) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey && !onButton) ? -1 : 0;
      if (dir) { e.preventDefault(); if (!e.repeat) this.go(dir, true); }
      if (e.key === "Home" || e.key === "End") { e.preventDefault(); this.goTo(e.key === "Home" ? 0 : LENGTH); }
    }, { signal });
    // anything else that moves the page (a screen reader, find in page)
    addEventListener("scroll", () => { const at = scrollY / innerHeight; if (Math.abs(at - this.put) > 0.2) this.goTo(nearestStop(at).at); }, { signal, passive: true });
  }

  /** On to the next scene, or back to the one before. A new push while travelling skips one further. */
  private go(dir: number, fresh: boolean) {
    if (this.cut || !this.state.ready) return;
    const g = this.goal, same = g && Math.sign(g.at - this.p) === dir;
    if (same && !fresh) return;
    const from = same && Math.abs(g.at - this.p) < 0.55 ? g.at : this.p, to = same && from === this.p ? null : nextStop(from, dir);
    if (!to) return;
    this.goal = { at: to.at };
  }

  private sync() { this.put = this.p; scrollTo({ top: this.p * innerHeight, behavior: "instant" }); }

  /** Travel to a place: along the road when it is next door, with the light when it is far. */
  goTo(at: number, then?: () => void) {
    if (!this.state.ready) return;
    const d = Math.abs(at - this.p), c = this.cut;
    if (!c || c.done) {
      if (d < 0.002) { this.goal = null; then?.(); return; }
      if (d < 1 && worldAt(at) === worldAt(this.p)) { this.goal = { at, then }; return; }
    }
    // a new choice in mid flight: the light turns to it from where it is, and a world that was opening closes again
    this.cut = { to: at, t: !c ? 0 : c.done ? 1 - c.t : c.t, done: false, then };
  }
  enter(w: WorldId) { this.goTo(entrance(w)); }
  /** Chosen on the ring's menu: start there. */
  begin(w: WorldId) {
    if (this.state.ready) return;
    this.leaveRoom(true);
    this.p = w === "west" ? 0 : entrance(w);
    this.lamp = null;
    this.sync();
    this.set({ world: w, progress: w === this.state.world ? 0.9 : 0 });
  }
  /** Back to the ring: everything here holds still until somewhere is chosen again. */
  rest() {
    this.free = false;
    this.goal = this.cut = null;
    this.v = 0;
    this.set({ ready: false, open: null, waiting: false });
  }
  home() { this.goTo(0); }

  /** A click on an object in a scene. */
  touch(id: string) {
    if (id.startsWith("a")) {
      const n = Number(id[1]) - 1;
      this.goTo(stop("room").at, () => { if (this.players.armoury?.ready) this.walk(n, () => this.set({ open: id })); else this.set({ open: id }); });
    } else this.goTo(stop(id).at, () => this.set({ open: id }));
  }
  close() { this.set({ open: null }); }
  /** The object we are standing at. */
  get place() { return this.state.world === "armoury" ? `a${this.room.at + 1}` : this.state.stop; }
  point(id: string | null) { this.hover = id; }

  private set(s: Partial<State>) {
    if ((Object.keys(s) as (keyof State)[]).every((i) => this.state[i] === s[i])) return;
    this.state = { ...this.state, ...s };
    this.emit(this.state);
  }

  // ---------------------------------------------------------------- loading

  private wideOk = false; // can this phone play the whole room?
  private async pick(): Promise<Journey["kind"]> {
    if (!("VideoDecoder" in window)) return "still";
    const w = this.phone ? 624 : 1648, h = 926;
    const ok = await VideoDecoder.isConfigSupported({ codec: this.phone ? "avc1.640020" : "avc1.64002a", codedWidth: w, codedHeight: h }).then((r) => !!r.supported, () => false);
    this.wideOk = ok && this.phone && await VideoDecoder.isConfigSupported({ codec: "avc1.64002a", codedWidth: FILMS.room.w, codedHeight: FILMS.room.h }).then((r) => !!r.supported, () => false);
    return ok ? (this.phone ? "phone" : "h264") : "still";
  }
  private clipAt(p: number): Clip { const w = worldAt(p); return w === "camp" ? "nest" : w; }

  private need(clip: Clip) {
    if (this.asked.has(clip)) return;
    if (clip === "armoury" && this.wideOk) this.need("room");
    this.asked.add(clip);
    if (this.kind === "still") return void (clip === "glitch" || this.picture(clip));
    const pl = (this.players[clip] = new Player(this.stage.gl, FILMS[clip]));
    void pl.load(`/footage/${clip}.${this.kind}.bin`, this.end.signal).then(() => { if (pl.failed) void this.picture(clip); });
  }
  private picture(clip: Clip) { return this.image(`/footage/${clip}.webp`, (t) => (this.stills[clip] = t)); }
  private async image(src: string, done: (t: WebGLTexture) => void) {
    try {
      const blob = await fetch(src, { signal: this.end.signal }).then((r) => { if (!r.ok) throw new Error(`${src} ${r.status}`); return r.blob(); });
      const img = await createImageBitmap(blob);
      if (this.end.signal.aborted) return;
      done(this.stage.texture(img));
      img.close();
    } catch (e) { if (!this.end.signal.aborted) console.warn(e); }
  }

  private paint() {
    const { west, city, armoury, nest } = this.fonts, T = (k: string, c: HTMLCanvasElement) => (this.art[k] = this.stage.texture(c));
    const [first, last] = me.name.toUpperCase().split(" ");
    T("name", lettering([first, last], west, { w: 2048, h: 1100, color: "#a3301f", shade: "#3d110a", wear: 0.55, seed: 4 }));
    T("city", lettering(this.phone ? ["NIGHT", "CITY"] : ["NIGHT CITY"], city, { w: 2048, h: this.phone ? 1300 : 620, color: "#ffffff" }));
    T("armoury", lettering(["The Armoury"], armoury, { w: 2048, h: 460, color: "#ffffff" }));
    T("nest", lettering(["HALLOWNEST"], nest, { w: 2048, h: 380, color: "#ffffff", spacing: 0.1 }));
    for (const p of projects) void this.image(`/show/board-${p.id}.webp`, (t) => (this.art[p.id] = t));
    T("doorL", door(true));
    T("doorR", door(false));
    T("pixel", pixel());
    T("flame", glow("rgba(255,255,255,.95)", "rgba(255,255,255,.34)"));
  }
  private size() { this.stage.resize(innerWidth, innerHeight, this.phone ? 2.2e6 : 3.7e6); }

  // ---------------------------------------------------------------- every frame

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.step(dt, now);
    if (this.seen || this.state.progress < 1) this.draw(dt);
    this.onFrame(this.frame);
  };

  private step(dt: number, now: number) {
    const st = this.stage, t = (st.time += dt);
    // until the visitor moves, the camera breathes
    const alone = clamp01((now - this.touched - 2500) / 1500) * (this.calm ? 0 : 1), ease = 1 - Math.exp(-dt * 4.5);
    st.mouse = [lerp(st.mouse[0], lerp(this.pointer[0], Math.sin(t * 0.42) * 0.55, alone), ease), lerp(st.mouse[1], lerp(this.pointer[1], Math.cos(t * 0.31) * 0.35, alone), ease)];
    this.push = Math.max(0, this.push - dt * 1.1);

    if (this.hold !== null) { this.p = this.hold; this.v = 0; this.goal = null; this.cut = null; }
    else if (this.cut) this.fly(this.cut, dt);
    else if (this.goal) this.travel(this.goal, dt);
    else if (!stopAt(this.p)) this.goal = { at: nearestStop(this.p).at };

    const world = worldAt(this.p), here = this.goal || this.cut ? null : stopAt(this.p);
    this.landed = this.cut ? 0 : this.landed + dt;
    this.set({ world, stop: here?.id ?? null, beside: world === "armoury" && this.room.at >= 0 ? `a${this.room.at + 1}` : null });
    if (this.state.open && !here && !this.cut) this.set({ open: null });

    const dive = world === "city" && !!this.state.open && !this.calm;
    this.slow = clamp01(this.slow + (dive ? dt / 0.7 : -dt / 0.42));
    const inCity = this.p > lerp(...spans.doors, 0.4) && this.p < lerp(...spans.glitch, 0.5);
    const city = this.players.city, more = !city || city.loaded === 1 || city.reach > this.drive * FPS + 12; // on a slow line the walk waits for its film
    this.drive = inCity ? (this.drive + (more ? dt : 0) * (1 - smooth(this.slow * 1.6)) * (this.calm ? 1 : 1 + 0.5 * Math.min(1, Math.abs(this.v) * 1.2))) % (FILMS.city.frames / FPS) : 0;
    if (world === "armoury") this.live(dt);
    if (this.state.ready) this.born += dt;

    // the worlds either side are kept at hand; the others give their memory back
    const at = this.clipAt(this.p), next = BESIDE[at], done = (c: Clip) => (this.kind === "still" && (c === "glitch" || !!this.stills[c])) || this.players[c]?.loaded === 1 || this.players[c]?.failed;
    this.need(at);
    if (done(at)) for (const c of next) { this.need(c); if (!done(c)) break; }
    if (this.state.ready && here && this.landed > 0.6 && done(at) && next.every(done)) st.camp.load(st.w, st.h); // everybody may ask for the camp from anywhere
    // closing a decoder or starting one costs the picture a beat: not while the light flies, nor as a world opens around it
    const calmly = this.landed > 0.6;
    if (calmly || this.phone) for (const c of ORDER) if (c !== at && !next.includes(c) && this.players[c]?.ready) this.players[c]!.free();
    if (this.players.room?.ready && (!["city", "armoury"].includes(at) || this.room.at >= 0)) this.players.room.free();
    // they already hold the frame we would arrive on. Not in the city: starting a decoder costs the picture a beat, and
    // the walk never stands still, so there it waits for the crash to cover it (see `there`)
    if (here && calmly && this.state.ready && world !== "city" && done(at)) for (const c of world === "camp" ? [at, ...next] : next) {
      const pl = this.players[c];
      if (!pl || pl.ready || pl.failed) continue;
      pl.seek(this.arrival(c, ORDER.indexOf(c) > ORDER.indexOf(at)), 1);
      break;
    }

    for (const it of items) {
      const to = this.hover === it.id || this.state.open === it.id ? 1 : 0;
      this.hotFor[it.id] = lerp(this.hotFor[it.id] ?? 0, to, 1 - Math.exp(-dt * (to ? 9 : 5)));
    }
    if (!this.state.ready) {
      const clip = this.clipAt(this.p), pl = this.players[clip];
      if (clip === "armoury" && this.players.room?.ready && !pl?.ready) pl?.seek(this.arrival(clip, true), 1); // on a phone the whole room is drawn as soon as it is in, and then nobody else asks for this one
      const progress = world === "camp" ? (this.stage.camp.failed ? 1 : this.stage.camp.progress) : this.kind === "still" || pl?.failed ? (this.stills[clip] ? 1 : 0.3) : pl ? Math.min(1, pl.loaded / (clip === "city" ? 0.15 : 0.3)) * 0.9 + (pl.ready ? 0.1 : 0) : 0;
      const shown = lerp(this.state.progress, progress, 1 - Math.exp(-dt * 12));
      this.set({ progress: shown > 0.985 && progress === 1 ? 1 : shown, ready: shown > 0.985 && progress === 1 && this.free });
    }
  }

  /** Sets off, cruises at the speed the footage was played, brakes into the stop. */
  private travel(g: { at: number; then?: () => void }, dt: number) {
    const d = g.at - this.p, dir = Math.sign(d), far = Math.abs(d), wait = this.v === 0 && !this.there(g.at);
    this.set({ waiting: wait });
    if (this.v === 0) this.going = 0; // however the last trip ended, this one starts softly
    if (wait) return; // better to stay a moment than to walk into an empty scene
    const cruise = pace(this.p, dir) * (dir < 0 ? 1.25 : 1) * (1 + 0.6 * smooth(this.push - 0.35)), grip = cruise / 0.28;
    // leans into the walk and settles out of it: the pull itself comes and goes gently, so nothing jerks at either end
    const x = Math.min(1, far / (cruise * 0.36)), most = cruise * Math.min(smooth(this.going / 0.55) + 0.02, x ** 0.6 * (1.6 - 0.6 * x) + 0.03);
    this.going += dt;
    this.v += Math.max(-grip * dt * 1.6, Math.min(grip * dt, dir * most - this.v));
    if (Math.abs(this.v) > most) this.v = Math.sign(this.v) * most;
    const step = this.v * dt;
    if (Math.sign(step) === dir && Math.abs(step) >= far - 1e-5) {
      this.p = g.at;
      this.v = 0;
      this.goal = null;
      this.wheel.locked = performance.now() + 700;
      this.sync();
      g.then?.();
    } else this.p = Math.max(0, Math.min(LENGTH, this.p + step));
  }
  /** Is there a picture for the world at this position? If not, sees to it. */
  private there(at: number) {
    const clip = this.clipAt(at), pl = this.players[clip];
    if (clip === "armoury" && !this.players.room?.ready) this.players.room?.seek(0, 1, true);
    if (worldAt(at) === "camp") { const c = this.stage.camp; c.load(this.stage.w, this.stage.h); return c.ready || c.failed; }
    if (pl?.failed || (pl?.ready && pl.reach >= (clip === "nest" ? seconds("nest", at) * FPS : 0))) return true;
    this.need(clip);
    if (this.kind === "still") return !!this.stills[clip];
    pl?.seek(this.arrival(clip, at > this.p), 1);
    return false;
  }
  /** The first frame anyone sees of a clip, coming from the world before it or the one after. */
  private arrival(c: Clip, onward: boolean) {
    const sec = onward ? { west: 0, city: 0, glitch: 0, armoury: 0, nest: 0.05, room: 0 }[c] : { west: seconds("west", lerp(...spans.doors, 0.46)), city: 0, glitch: 4, armoury: 0, nest: SEC.n4, room: 0 }[c];
    return Math.min(FILMS[c].frames - 1, Math.floor(sec * FPS));
  }
  /** The world closes around the light, the light carries on, and the next world opens around it. */
  private fly(c: NonNullable<Journey["cut"]>, dt: number) {
    const clip = this.clipAt(c.to), ready = this.there(c.to);
    if (c.t < 0.5 || ready) c.t += dt / (this.calm ? 0.8 : 1.15);
    if (c.t >= 0.5 && !c.done) {
      c.t = 0.5;
      // the light waits in the dark for the first frame of the place we are going to
      this.p = c.to;
      this.v = 0;
      this.goal = null;
      if (clip !== "armoury") this.leaveRoom(true);
      this.sync();
      if (ready) c.done = true;
    }
    this.set({ waiting: c.t >= 0.5 && !ready });
    if (c.t >= 1) { this.cut = null; c.then?.(); }
  }

  /** How much of the page's own things (the book, the names, the camp) is there during a jump. */
  private get veil() { const t = this.cut?.t; return t === undefined ? 1 : t < 0.5 ? 1 - smooth(t / 0.36) : smooth((t - 0.6) / 0.4); }

  /** Where the light belongs at this moment of the journey. All of it follows the position, so going back plays it backwards. */
  private belongs(): Lamp {
    const { p, stage: { w: W, h: H, time } } = this, { doors, glitch, flame, night } = spans, d = through(p, doors), g = through(p, glitch), f = through(p, flame), n = through(p, night);
    const make = ([x, y]: [number, number], r: number, power: number, tint: RGB, square = 0): Lamp => ({ x, y, r: H * r, power, tint, square });
    const mid: [number, number] = [W / 2, H * 0.5], mix = (a: [number, number], b: [number, number], t: number): [number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
    if (n > 0) { // it leaves the sleeping knight, sinks through the dark, and lights the fire
      const from = this.at.knight ?? mid, fire = this.at.fire ?? mid, t = smooth((n - 0.34) / 0.44), y = lerp(from[1] - H * 0.05 * smooth((n - 0.12) / 0.26), fire[1], t);
      const land = smooth((n - 0.74) / 0.08);
      return make([lerp(from[0], fire[0], t), y], 0.075 + 0.2 * land, smooth((n - 0.12) / 0.2) * (1 - smooth((n - 0.8) / 0.16)), blend(PALE, FIRE, smooth((n - 0.42) / 0.32)));
    }
    if (f > 0) { // the armoury's green flame cools, drifts and becomes the light the knight stands in
      const from = this.at.flame ?? [W, 0], to = this.at.knight ?? [W * 0.5, H * 0.6], t = smooth((f - 0.28) / 0.36), arc = Math.sin(t * Math.PI), [x, y] = mix([Math.max(0, Math.min(from[0], W * 1.02)), Math.max(from[1], 0)], to, t);
      return make([x, y - arc * H * 0.1], (0.1 + 0.05 * arc) * (1 + 0.04 * Math.sin(time * 13)), smooth((f - 0.16) / 0.14) * (1 - smooth((f - 0.74) / 0.24)), blend(GREEN, PALE, t));
    }
    if (g > 0) { // the crash takes everything but one pixel, and the pixel lights the armoury's brazier
      const last = this.at.c3 ?? mid, t = smooth((g - 0.7) / 0.24), square = smooth((g - 0.08) / 0.08) * (1 - smooth((g - 0.68) / 0.08)), from = this.at.flame ?? [W, 0];
      const [x, y] = mix(mix(last, [mid[0], H * 0.7], smooth(g / 0.16)), [Math.min(from[0], W * 1.02), Math.max(from[1], 0)], t);
      return make([x, y - Math.sin(t * Math.PI) * H * 0.08], lerp(0.1, 0.045, square) + 0.12 * smooth((g - 0.88) / 0.08), lerp(0.4, 1, smooth(g / 0.08)) * (1 - smooth((g - 0.9) / 0.1)), t > 0 ? blend(RED, GREEN, t) : blend(BOARDS[2].tint, RED, smooth(g / 0.1)), square);
    }
    if (d >= 0.5) { // through the doors and off down the street, to come back as the sun on the first billboard
      const far = this.at.far ?? mid;
      if (d < 1) return make(mix(mid, far, smooth((d - 0.5) / 0.34)), lerp(0.13, 0.03, smooth((d - 0.5) / 0.4)), 1 - smooth((d - 0.66) / 0.24), blend(SUN, BOARDS[0].tint, smooth((d - 0.55) / 0.3)));
      const i = Math.max(0, Math.min(2, Math.floor((p - stop("c1").at) / 0.8 + 1e-6))), x = (p - stop(BOARDS[i].id).at) / 0.8, here = this.at[BOARDS[i].id] ?? far, rest = 0.34 + 0.05 * Math.sin(time * 1.7);
      if (x <= 0) return make(here, lerp(0.02, 0.13, 1 / (1 - x * 5.5)), lerp(rest, 0.95, smooth(-x / 0.12)) * smooth((x + 1) / 0.35), BOARDS[0].tint);
      const next = Math.min(2, i + 1), t = smooth((x - 0.06) / 0.5), to = this.at[BOARDS[next].id] ?? far, up = Math.sin(t * Math.PI);
      return make(mix(here, to, t), lerp(0.13, 0.055, up), lerp(rest, 0.95, smooth(x / 0.1) * (1 - smooth((x - 0.88) / 0.12))), blend(BOARDS[i].tint, BOARDS[next].tint, t));
    }
    // the sun over the street. It sinks into the gap between the doors as they close
    const sun = this.at.sun ?? mid, t = smooth(d / 0.4);
    return make(mix(sun, mid, t), lerp(0.24, 0.13, t), lerp(0.16, 1, smooth(d / 0.16)) * smooth((this.born - 0.3) / 1.4), SUN);
  }

  /** Moves the light: with the scene when it belongs to one, with a weight of its own when it flies between worlds. */
  private carry(dt: number) {
    const { w: W, h: H } = this.stage, to = this.belongs(), c = this.cut;
    if (c) {
      const lone = smooth(c.t / 0.16) * (1 - smooth((c.t - 0.72) / 0.28));
      if (c.t <= 0.5) { to.x = W / 2; to.y = H * 0.48; }
      to.r = lerp(to.r, H * (0.1 + 0.012 * Math.sin(this.stage.time * 5)), lone);
      to.power = this.calm ? 0 : lerp(to.power, 1, lone);
    }
    if (!this.lamp) { this.lamp = { ...to, vx: 0, vy: 0, loose: 0 }; return; }
    const l = this.lamp;
    l.loose = c ? 1 : Math.max(0, l.loose - dt / 0.5);
    // a spring without a bounce, the stiffer the more the light belongs to the scene
    const time = 0.15 * l.loose, follow = l.loose ? 1 - Math.exp(-dt * lerp(40, 9, l.loose)) : 1, x0 = l.x, y0 = l.y;
    if (time > 0.004) {
      const k = 2 / time, e = Math.exp(-k * dt), ax = l.x - to.x, ay = l.y - to.y, bx = l.vx + k * ax, by = l.vy + k * ay;
      l.x = to.x + (ax + bx * dt) * e; l.y = to.y + (ay + by * dt) * e;
      l.vx = (l.vx - k * bx * dt) * e; l.vy = (l.vy - k * by * dt) * e;
    } else { l.x = to.x; l.y = to.y; l.vx = lerp(l.vx, (l.x - x0) / dt, 0.4); l.vy = lerp(l.vy, (l.y - y0) / dt, 0.4); }
    l.r = lerp(l.r, to.r, follow); l.power = lerp(l.power, to.power, follow); l.square = lerp(l.square, to.square, follow); l.tint = blend(l.tint, to.tint, follow);
  }

  /** A core and a wide soft halo, drawn out along the way it is going. In a scene's own pixels, so it can stand behind things. */
  private shine(v: View = { x: this.stage.w / 2, y: this.stage.h / 2, k: 1 }, pic: Picture | null = null, share = 1, behind?: "sky") {
    const l = this.lamp, st = this.stage;
    if (!l || l.power * share < 0.004) return;
    const x = (l.x - st.w / 2) / v.k + v.x, y = (l.y - st.h / 2) / v.k + v.y, r = l.r / v.k, speed = Math.hypot(l.vx, l.vy) / st.h, long = 1 + Math.min(1.5, speed * 0.55), a = Math.atan2(l.vy, l.vx), c = Math.cos(a), s = Math.sin(a);
    const turned = (rx: number, ry: number): Quad => [[-rx, -ry], [rx, -ry], [rx, ry], [-rx, ry]].flatMap(([i, j]) => [x + i * c - j * s, y + i * s + j * c]) as Quad;
    const alpha = l.power * share;
    st.drawSprite(this.art.flame, turned(r * long, r / Math.sqrt(long)), v, { mode: "light", alpha: alpha * (1 - l.square), tint: l.tint, behind }, pic);
    st.drawSprite(this.art.flame, box(x - r * 5.5, y - r * 5.5, r * 11, r * 11), v, { mode: "light", alpha: alpha * 0.34 * (1 - 0.6 * l.square), tint: l.tint, behind }, pic);
    if (l.square > 0.01) st.drawSprite(this.art.pixel, box(x - r, y - r, r * 2, r * 2), v, { mode: "light", alpha: alpha * l.square, tint: [1, 0.36, 0.28] });
  }

  /** The dark that closes and opens around it. */
  private dark(c: NonNullable<Journey["cut"]>) {
    const st = this.stage, l = this.lamp!, all = Math.hypot(st.w, st.h) * 1.25;
    if (this.calm) return st.drawNight(0, 0, 0, 1 - smooth(Math.abs(c.t - 0.5) / 0.42));
    const open = c.t < 0.5 ? (1 - smooth(c.t / 0.44)) ** 1.6 : smooth((c.t - 0.54) / 0.46) ** 1.6;
    st.drawNight(l.x, l.y, all * open);
  }

  // ---------------------------------------------------------------- the armoury lives on its own clock

  private live(dt: number) {
    const r = this.room, stand = r.side ? BACK : STAND;
    if (r.at >= 0) void this.players.armoury?.more(`/footage/back.${this.kind}.bin`, this.end.signal); // he may turn round
    if (r.to >= 0) { // walking
      r.sec += dt;
      if (r.sec >= stand[r.to][0]) { r.at = r.to; r.to = -1; r.then?.(); r.then = undefined; }
      return;
    }
    if (r.at < 0) { // the room, seen whole: a second of it, there and back
      r.sec += r.back ? -dt : dt;
      if (r.sec > ROOM[1]) { r.sec = ROOM[1]; r.back = true; }
      if (r.sec < ROOM[0]) { r.sec = ROOM[0]; r.back = false; }
      if (this.phone) this.glide(dt);
      return;
    }
    if (this.p !== stop("room").at) return this.leaveRoom();
    r.sec += dt;
    if (r.sec > stand[r.at][1]) this.jump(stand[r.at][0] + 0.25, 0.3);
  }
  /** A phone in the room: the glide on arrival, then wherever the finger leaves it. */
  private glide(dt: number) {
    const l = this.look, [a, b, c, d] = GLIDE, half = this.stage.w / 2 / this.scale, end = FILMS.armoury.w - half;
    if (this.p !== stop("room").at) { // from Night City it opens on the first weapons, from Hallownest on the last
      const back = this.p > stop("room").at;
      l.t = back ? b : 0;
      l.v = 0;
      l.held = false;
      if (!back) l.x = HOME; else if (this.v < 0) l.x = lerp(l.x, FAR, 1 - Math.exp(-dt * 4));
      return;
    }
    if (l.held) { l.x = Math.max(half, Math.min(end, l.x)); return; }
    if (!Number.isFinite(l.t) || this.calm) { l.x = Math.max(half, Math.min(end, l.x + l.v * dt)); l.v *= Math.exp(-dt * 4); return; }
    if (!this.state.ready || !this.whole) return;
    l.t += dt;
    const to = l.t < c ? smooth((l.t - a) / (b - a)) : 1 - smooth((l.t - c) / (d - c));
    l.x = lerp(l.x, lerp(HOME, FAR, to), 1 - Math.exp(-dt * 5));
    if (l.t > d + 1) l.t = Infinity;
  }
  /** Is the picture on screen wide enough to look around in? */
  private whole = false;
  private get roaming() { return this.whole && this.room.at < 0 && this.room.to < 0 && this.state.stop === "room" && !this.state.open; }
  private get scale() { return (this.stage.h / FILMS.armoury.h) * 1.025; }
  private walk(n: number, then: () => void) {
    const r = this.room;
    if (r.at === n && r.to < 0) return then();
    const pl = this.players.armoury, next = n === r.at + 1 && r.to < 0, last = n === r.at - 1 && r.to < 0 && !!pl?.long;
    this.set({ open: null });
    if (last) { if (!r.side || r.sec < BACK[r.at][1] - 0.4) this.jump(BACK[r.at][1], 0.14); }
    else if (next) this.jump(r.at < 0 ? ROOM[1] : STAND[r.at][1], this.whole ? 0.32 : 0.14);
    else this.jump(STAND[n][0] - 0.6, 0.32);
    r.side = last ? 1 : 0;
    r.to = n;
    r.back = false;
    r.then = then;
  }
  private leaveRoom(now = false) {
    const r = this.room;
    if (now) this.look = { x: HOME, v: 0, t: 0, held: false, at: HOME };
    if (r.at < 0 && r.to < 0) return;
    r.at = r.to = -1;
    r.side = 0;
    r.back = false;
    r.then = undefined;
    if (now) r.sec = ROOM[0]; else this.jump(ROOM[0], 0.4);
  }
  /** Goes to another moment of the recording under a short dissolve. */
  private jump(sec: number, d: number) { this.dissolve(this.whole && this.players.room?.ready ? "room" : "armoury", sec, d, "armoury"); this.room.sec = sec; }
  private dissolve(clip: Clip, sec: number, d: number, into = clip) {
    const pl = this.players[clip], s = pl?.frame(), old = this.fades[into];
    if (!pl || !s) return;
    if (old) this.stage.gl.deleteTexture(old.tex);
    this.fades[into] = { tex: pl.keep(s), left: this.left(clip, s.frame), t: 0, d, want: Math.floor(sec * FPS), from: into === clip ? undefined : this.look.at };
  }

  // ---------------------------------------------------------------- pictures

  private left(clip: Clip, f: number) { const src = FILMS[clip].src; return this.kind === "phone" ? (src ? src[Math.max(0, Math.min(src.length - 1, f))] : (FILMS[clip].w - FILMS[clip].pw) / 2) : 0; }

  private shot(clip: Clip, sec: number, dt: number, dir = 1, loop = false): { pic: Picture; f: number } | null {
    const film = FILMS[clip], f = Math.max(0, Math.min(film.frames - 1, Math.floor(sec * FPS + 0.01))), pl = this.players[clip];
    pl?.seek(f, dir, loop);
    const s = pl?.frame(), fade = this.fades[clip];
    if (s) {
      const pic: Picture = { tex: s.tex, w: this.kind === "phone" ? film.pw : film.w, h: film.h, left: this.left(clip, s.frame) };
      if (fade) {
        if (Math.abs(s.frame - f) < 8) fade.t += dt; // the new moment has to be there before the old one goes
        const mix = fade.t === 0 ? 1 : 1 - smooth(fade.t / fade.d);
        if (mix <= 0) { this.stage.gl.deleteTexture(fade.tex); delete this.fades[clip]; } else pic.old = { tex: fade.tex, left: fade.left, mix };
      }
      return { f: s.frame, pic };
    }
    const still = this.stills[clip];
    return still ? { f, pic: { tex: still, w: film.w, h: film.h, left: 0 } } : null;
  }

  private view(clip: Clip, pic: Picture, f: number, zoom = 1, dx = 0, dy = 0): View {
    const { w: W, h: H, mouse: m } = this.stage, k = Math.max(W / pic.w, H / pic.h) * 1.025 * zoom, hw = W / 2 / k, hh = H / 2 / k;
    const mid = this.phone && pic.w === FILMS[clip].w ? this.wide(clip, f) : pic.left + pic.w / 2;
    return { x: Math.max(pic.left + hw, Math.min(pic.left + pic.w - hw, mid + dx + m[0] * 8)), y: Math.max(hh, Math.min(pic.h - hh, pic.h / 2 + dy + m[1] * 5)), k };
  }
  private wide(clip: Clip, f: number) { const { src, pw, w } = FILMS[clip]; return src ? src[Math.min(src.length - 1, f)] + pw / 2 : w / 2; }
  /** How much further down a phone title has to hang to clear the two rows of the nav (short phones). */
  private low(v: View) { return this.phone ? Math.max(0, (112 * this.stage.w) / innerWidth / v.k - 118) : 0; }
  private top(v: View) { return v.y - this.stage.h / 2 / v.k; }
  /** Lettering is laid out for a wide window. In a squarer one it shrinks and moves in until it fits. */
  private fit(q: Quad, v: View, from = 0): Quad {
    if (this.phone) return q;
    const half = this.stage.w / 2 / v.k - 40, L = Math.max(from, v.x - half), R = v.x + half, x0 = Math.min(q[0], q[6]), x1 = Math.max(q[2], q[4]), s = Math.min(1, (R - L) / (x1 - x0)), cx = (x0 + x1) / 2, r = ((x1 - x0) / 2) * s;
    const to = Math.max(L + r, Math.min(R - r, cx));
    return about(q, [cx, q[1]], s).map((n, i) => (i % 2 ? n : n + to - cx)) as Quad;
  }
  private toScreen(v: View, x: number, y: number): [number, number] { return [(x - v.x) * v.k + this.stage.w / 2, (y - v.y) * v.k + this.stage.h / 2]; }
  private spot(id: string, v: View, q: Quad) {
    const d = innerWidth / this.stage.w, xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < 8; i += 2) { const [x, y] = this.toScreen(v, q[i], q[i + 1]); xs.push(x * d); ys.push(y * d); }
    const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, cx = x + w / 2, cy = y + h / 2;
    if (cx > 24 && cx < innerWidth - 24 && cy > 60 && cy < innerHeight - 30) this.frame.spots.push({ id, x, y, w, h });
  }

  private draw(dt: number) {
    const { p, stage: st, frame: fr } = this, { doors, glitch, flame, night } = spans;
    fr.p = p;
    fr.speed = Math.abs(this.v);
    fr.spots = [];
    fr.places = null;
    fr.mouse = st.mouse;
    fr.veil = this.veil;
    fr.camp = smooth((p - night[1] + 0.25) / 0.25);
    fr.title = (1 - smooth(p / 0.3)) * this.veil;
    fr.camp *= this.veil;
    fr.book = this.veil * Math.min(smooth((p - stop("book").at + 0.34) / 0.34), 1 - smooth((p - doors[0]) / 0.2));
    this.carry(dt);
    st.clear();
    const d = through(p, doors), g = through(p, glitch), f = through(p, flame), n = through(p, night);
    if (d < 0.46) this.west(d, dt);
    if (d >= 0.44 && g < 0.5) this.city(d, g, dt);
    const under = d < 1 && !this.cut; // in the West and at the doors the light stands behind things
    if (under && d >= 0.46) this.shine();
    if (d > 0 && d < 1) this.doors(d);
    if (g > 0.78 && f < 1) this.armoury(g, f, dt);
    if (g > 0 && g < 1) this.failure(g, dt);
    if (n > 0) { // one world goes out, for a moment there is only the light, and the night comes up around it
      st.camp.load(st.w, st.h);
      st.camp.up = 1 - smooth((n - 0.4) / 0.6);
      const lit = this.calm || !this.cut || this.cut.t < 0.5 ? 1 : smooth((this.cut.t - 0.74) / 0.26), [x, y] = st.camp.heart(st.w, st.h);
      this.at.fire = [x, y];
      st.drawCamp(smooth((n - 0.47) / 0.35), smooth((n - 0.76) / 0.16) * lit); // the fire is out until the light reaches it
      fr.places = st.camp.places(innerWidth, innerHeight);
    } else {
      st.camp.sleep();
    }
    if (f > 0 && n < 1) this.nest(f, n, dt);
    if (this.cut) this.dark(this.cut);
    if (!under) this.shine();
  }

  private west(d: number, dt: number) {
    const st = this.stage, opening = clamp01(this.born / 1.6), sec = this.p < 0.0005 ? SEC.title * Math.min(1, this.born / SEC.title) : seconds("west", this.p), s = this.shot("west", sec, dt, Math.sign(this.v) || 1);
    if (!s) return;
    const near = settled(this.p, "book"), v = this.view("west", s.pic, s.f, 1 + 0.07 * (1 - outBack(opening)) * (this.calm ? 0 : 1) + 0.5 * smooth(d / 0.46) ** 2);
    st.drawScene(s.pic, v, { gain: Math.min(1 - 0.5 * near * (d ? 1 : 1), 1 - smooth((d - 0.12) / 0.3)) });
    if (!this.cut) {
      const low = smooth(d / 0.3); // high up it is behind the houses and the clouds are lit by it; low down it is in the street
      this.shine(v, s.pic, 1 - low, "sky");
      this.shine(v, s.pic, low);
    }
    this.at.sun = this.toScreen(v, ...WEST_SUN);
    const gone = smooth(this.p / 0.42);
    if (gone < 1) {
      const top = this.top(v) + this.low(v), q = this.phone ? box(v.x - 178, top + 118, 380, 206) : this.fit(box(346, Math.max(80, top + 80), 600, 292), v, 300);
      st.drawSprite(this.art.name, q, v, { alpha: this.calm ? (1 - gone) * smooth((this.born - 0.1) / 0.5) : 1 - smooth((gone - 0.5) / 0.35), come: this.calm ? undefined : { how: "paint", show: (1 - gone) * smooth((this.born - 0.2) / 1.5) }, tint: [0.98, 0.95, 0.93], parallax: this.calm ? 0 : -9, behind: this.kind === "still" ? undefined : "sky" }, s.pic);
    }
  }

  /** Two batwing doors swing shut on the West and open on Night City. */
  private doors(d: number) {
    const { w: W, h: H } = this.stage, id: View = { x: W / 2, y: H / 2, k: 1 }, shut = smooth(d / 0.44), open = clamp01((d - 0.5) / 0.4), a = d < 0.47 ? (1 - shut) * 1.5 : outBack(open) * 1.5;
    const walk = 1 + 0.9 * open ** 2, lw = (W / 2) * walk + 2, lh = Math.min(H * 1.36, (W / 2) * 2.05) * walk, near = d < 0.47 ? 1 + Math.sin(a) * 0.5 : 1 / (1 + Math.sin(a) * 0.45), reach = lw * Math.max(0, Math.cos(a));
    const lit = d < 0.47 ? lerp(0.75, 0.34, shut) : lerp(0.34, 0.95, smooth(open * 1.6)), cold: [number, number, number] = d < 0.47 ? [lit, lit * 0.96, lit * 0.9] : [lit, lit * 0.9, lit * 0.86], alpha = 1 - smooth((d - 0.86) / 0.1);
    for (const side of [-1, 1]) {
      const hinge = W / 2 + side * lw, edge = hinge - side * reach, h1 = lh / 2, h2 = h1 * near, L = side < 0 ? hinge : edge, R = side < 0 ? edge : hinge, hl = side < 0 ? h1 : h2, hr = side < 0 ? h2 : h1;
      this.stage.drawSprite(side < 0 ? this.art.doorL : this.art.doorR, [L, H / 2 - hl, R, H / 2 - hr, R, H / 2 + hr, L, H / 2 + hl], id, { alpha, tint: cold });
    }
    // shut, all that is left of the light is the line between them
    const seam = this.cut || !this.lamp ? 0 : smooth((d - 0.3) / 0.13) * (1 - smooth((d - 0.5) / 0.08));
    for (const [w, h, power] of [[0.012, 0.42, 1], [0.16, 0.5, 0.4]]) this.stage.drawSprite(this.art.flame, box(W / 2 - H * w, H * (0.5 - h), H * w * 2, H * h * 2), id, { mode: "light", alpha: seam * power, tint: SUN });
  }

  private city(d: number, g: number, dt: number) {
    const st = this.stage, s = this.shot("city", this.drive, dt, 1, true);
    if (!s) return;
    // the walk is a loop: its one cut is dressed as the interference that later takes over
    const T = FILMS.city.frames / FPS, seam = this.calm ? 0 : Math.max(0, 1 - Math.min(this.drive, T - this.drive) / 0.1) * 0.5, fail = smooth((g - 0.04) / 0.32);
    const v = this.view("city", s.pic, s.f, 1 + 0.4 * (1 - smooth((d - 0.44) / 0.56)) + 0.05 * fail + 0.05 * smooth(this.slow), 0, -26 * smooth(this.slow));
    this.at.far = this.toScreen(v, 755, 414);
    const by = Math.max(0, (this.p - stop("drive").at) / 0.8), on = smooth((d - 0.66) / 0.34), title = (this.calm ? on : smooth((d - 0.66) / 0.05)) * (1 - smooth((by - 0.32) / 0.3));
    const from = BOARDS.find((b) => Math.abs(this.p - stop(b.id).at) < 0.1); // the poster time slows around
    const glare = smooth((this.drive - 11.4) / 1.2) * (1 - smooth((this.drive - 15.6) / 1.4)); // he looks into the sun; the sky is held down while the pale title stands in it
    st.drawScene(s.pic, v, { gain: (1 - 0.42 * glare * title) * smooth((d - 0.47) / 0.16) * (1 - 0.45 * smooth((g - 0.03) / 0.12)) * (1 - smooth((g - 0.3) / 0.13)), glitch: Math.max(seam, fail * (0.35 + 0.65 * Math.abs(Math.sin(st.time * 7)))), red: smooth((g - 0.03) / 0.12), slow: this.slow && from ? { x: lerp(from.quad[0], from.quad[2], 0.5), y: 270, r: 1750 * (1 - (1 - this.slow) ** 2) } : undefined });
    if (title > 0) {
      const top = Math.max(0, this.top(v)), q = this.phone ? box(v.x - 157, top + 118 + this.low(v), 315, 248) : this.fit(box(126, 146, 1258, 480), v);
      st.drawSprite(this.art.city, about(q, [755, 464], 1 + by ** 2 * 1.3), v, { alpha: 0.97 * title, come: this.calm ? undefined : { how: "neon", show: (d - 0.68) / 0.32 }, parallax: this.calm ? 0 : -12, tint: [1, 0.96, 0.9], behind: "light" }, s.pic);
    }
    for (const b of BOARDS) {
      const x = (this.p - stop(b.id).at) / 0.8;
      if (x < -1 || x > 0.8 || !this.art[b.id]) continue;
      const size = x < 0 ? 1 / (1 - x * 5.5) : 1 / (1 - x * 1.05), hot = this.hotFor[b.id], bob = this.calm ? 0 : Math.sin(st.time * 1.3) * 3;
      const q = about(this.fit(this.phone ? (b.phone.map((n, i) => (i % 2 ? n + this.low(v) : n + v.x - 755)) as Quad) : b.quad, v), b.vp, size).map((n, i) => (i % 2 ? n + bob : n)) as Quad;
      this.at[b.id] = this.toScreen(v, ...onQuad(q, ...b.sun));
      const come = this.calm ? undefined : { how: "cut" as const, show: clamp01((x + 0.46) / 0.42) }, still = b === from ? smooth(this.slow) : 0, side = b.quad[0] > b.vp[0] ? -1 : 1;
      const alpha = smooth((size - 0.18) / 0.2) * (1 - smooth((x - 0.25) / 0.3)) * (1 - smooth(g / 0.12));
      // the box it is mounted on, seen down its side
      if (!come || come.show > 0.5) for (let i = 4; i; i--) st.drawSprite(this.art[b.id], about(q, b.vp, 1 - 0.011 * i), v, { alpha, tint: i === 4 ? [0.02, 0.02, 0.03] : [0.05, 0.05, 0.065], flat: 1, parallax: this.calm ? 0 : -10 }, s.pic);
      // it keeps its colours when the street loses them, and leaves copies of itself behind on the way to the panel
      if (still) for (let i = GHOSTS.length; i; i--) st.drawSprite(this.art[b.id], about(q, b.vp, 1 - 0.018 * i * still).map((n, k) => (k % 2 ? n : n + side * 30 * i * still)) as Quad, v, { alpha: alpha * still * (1 - 0.14 * i), tint: GHOSTS[i - 1], flat: 1, parallax: -10 }, s.pic);
      st.drawSprite(this.art[b.id], q, v, { alpha, come, split: this.calm ? 0 : 0.0045 * hot * (1 - still), tint: [0.93, 0.93, 0.93], parallax: this.calm ? 0 : -10 }, s.pic);
      st.drawSprite(this.art[b.id], q, v, { alpha: alpha * (0.05 + 0.13 * hot), mode: "light", scan: 1, come, parallax: this.calm ? 0 : -10 }, s.pic);
      if (Math.abs(x) < 0.04) this.spot(b.id, v, q);
    }
  }

  /** Night City crashes: the game's own failure screen, laid over the walk as light. */
  private failure(g: number, dt: number) {
    const s = this.shot("glitch", seconds("glitch", this.p), dt, Math.sign(this.v) || 1);
    if (s && this.players.glitch?.ready) this.stage.drawScene(s.pic, this.view("glitch", s.pic, s.f, this.phone ? 0.92 : 1.1), { add: true, gain: 1.5 * smooth(g / 0.06) * (1 - smooth((g - 0.9) / 0.08)) });
  }

  private armoury(g: number, f: number, dt: number) {
    const st = this.stage, r = this.room, idle = r.at < 0 && r.to < 0, sweep = FILMS.room.frames, at = Math.floor(r.sec * FPS + 0.01);
    const all = idle && this.players.room ? this.shot("room", (r.back ? sweep - at : at) / FPS, dt, 1, true) : null, s = all ?? this.shot("armoury", r.sec, dt, idle && r.back ? -1 : 1), wake = smooth((g - 0.82) / 0.18), dark = smooth(f / 0.4), i = r.at + 1, cam = r.side ? CAM_BACK : CAM;
    if (!s) return;
    const clip = all ? "room" : "armoury", whole = this.phone && idle && s.pic.w === FILMS.armoury.w, look = this.look;
    if (whole && !this.whole) look.x = look.at; // carry on from the narrow picture
    this.whole = whole;
    const lean = whole ? look.x - this.wide(clip, s.f) : this.phone && r.at >= 0 ? Math.max(-90, Math.min(90, (WEAPONS[r.at][0] + cam[i][0] - s.pic.left - s.pic.w / 2) * 0.55)) : 0;
    const v = this.view(clip, s.pic, s.f, 1 + 0.3 * dark, lean + 420 * dark, -420 * dark), from = this.fades[clip]?.from;
    if (s.pic.old && from !== undefined) s.pic.old.left += v.x - from; // the room stays where it was on screen while it fades
    look.at = v.x;
    this.at.flame = this.toScreen(v, ...FLAME);
    let hot: SceneLook["hot"];
    const here = r.to < 0 && !f && g === 1;
    WEAPONS.forEach(([x, y], n) => {
      const id = `a${n + 1}`, power = this.hotFor[id] ?? 0, cx = x + cam[i][0], cy = y + cam[i][1], rx = n === 2 ? 92 : 70, ry = n === 2 ? 104 : 92;
      if (here && power > (hot?.power ?? 0.01)) hot = { x: cx, y: cy, rx: rx * 1.4, ry: ry * 1.3, power, tint: [1, 0.62, 0.25] };
      if (here && cx > 40 && cx < 1610 && cy > 40 && cy < 890) this.spot(id, v, box(cx - rx, cy - ry, rx * 2, ry * 2));
    });
    st.drawScene(s.pic, v, { gain: wake * (1 - smooth((f - 0.26) / 0.18)), quiet: dark, light: { x: FLAME[0], y: FLAME[1], r: lerp(900, 130, dark), tint: [0.2, 0.5, 0.3] }, hot, glitch: g < 1 ? (1 - wake) * 0.9 : 0, red: g < 1 ? 1 - wake : 0 });
    const title = idle ? (this.calm ? wake : smooth((g - 0.84) / 0.03)) * (1 - smooth(f / 0.12)) : 0, come = this.calm ? undefined : { how: "gold" as const, show: clamp01((g - 0.86) / 0.14) };
    if (title > 0) {
      if (this.phone) st.drawSprite(this.art.armoury, box((whole ? HOME : v.x) - 184, 596, 368, 83), v, { mode: "light", alpha: 0.95 * title, come, tint: [1, 0.8, 0.46] }, s.pic);
      else { // laid into the empty floor, along the tiles
        const inlay: Quad = [836, 508, 1210, 683, 1118, 726, 744, 551]; // clear of the row of weapons
        st.drawSprite(this.art.armoury, inlay, v, { mode: "paint", alpha: 0.96 * title, come, tint: [2.1, 1.65, 0.95] }, s.pic);
        st.drawSprite(this.art.armoury, inlay, v, { mode: "light", alpha: 0.34 * title, come, tint: [1, 0.7, 0.36] }, s.pic);
      }
    }
  }

  private nest(f: number, n: number, dt: number) {
    const st = this.stage, scroll = (i: number) => FILMS.nest.scroll![Math.max(0, Math.min(FILMS.nest.frames - 1, Math.round(i)))];
    const seated = this.p >= stop("n4").at - 1e-6, still = this.p <= stop("still").at + 1e-6, x = st.time % 1.6;
    // he stands still when Hallownest opens, so that moment can breathe: a second of it, there and back.
    // On the bench time runs on by itself, and once the dream has drifted past, the quiet end goes there and back
    if (!seated && this.seat > 0.3) this.dissolve("nest", SEC.n4, 0.45);
    this.seat = seated ? this.seat + dt : 0;
    const q = this.seat - 4.4, sit = q < 0 ? this.seat : 4.4 + (q % 6.2 < 3.1 ? q % 6.2 : 6.2 - (q % 6.2));
    const sec = seated ? SEC.n4 + sit : still ? 0.05 + (x < 0.8 ? x : 1.6 - x) * 0.5 : Math.max(SEC.still, seconds("nest", this.p));
    const s = this.shot("nest", sec, dt, seated ? (q > 0 && q % 6.2 > 3.1 ? -1 : 1) : still ? (x < 0.8 ? 1 : -1) : Math.sign(this.v) || 1);
    const entering = f < 1, grow = clamp01((f - 0.58) / 0.42);
    let glowAt: [number, number] = [st.w * 0.5, st.h * 0.6];
    if (s) {
      const lean = this.phone ? THINGS.reduce((sum, t) => sum + settled(this.p, t.id, 0.4) * Math.max(-80, Math.min(80, t.x - s.pic.left - s.pic.w / 2)), 0) : 0;
      const v = this.view("nest", s.pic, s.f, 1 + 0.08 * (1 - smooth(f)) + 0.1 * smooth(n), lean), asleep = clamp01((n - 0.03) / 0.41);
      v.y += (smooth(n) * st.h * 0.045) / v.k;
      glowAt = this.toScreen(v, ...KNIGHT);
      let hot: SceneLook["hot"], best = 0.01;
      for (const t of THINGS) {
        const near = settled(this.p, t.id, 0.25), cx = t.x + scroll(s.f) - scroll(t.sec * FPS), power = Math.max(this.hotFor[t.id] ?? 0, 0.3 + 0.1 * Math.sin(st.time * 1.7)) * near;
        if (near > 0.9 && !n) this.spot(t.id, v, box(cx - t.rx, t.y - t.ry, t.rx * 2, t.ry * 2));
        if (power > best) { best = power; hot = { x: cx, y: t.y, rx: t.rx * 1.35, ry: t.ry * 1.35, power, tint: t.id === "n1" ? [1, 0.42, 0.42] : [0.62, 0.8, 1] }; }
      }
      if (asleep < 1 && (!entering || grow > 0)) st.drawScene(s.pic, v, { hot, reveal: entering ? { kind: "glow", x: glowAt[0], y: glowAt[1], r: grow ** 1.7 * Math.hypot(st.w, st.h) * 1.3, soft: 0.45 } : asleep > 0 ? { kind: "sleep", x: glowAt[0], y: glowAt[1], r: asleep, soft: st.h * 0.5 } : undefined });
      this.at.knight = glowAt;
      const come = (f - 0.78) / 0.22, title = smooth(this.calm ? come : come * 6) * (1 - smooth((this.p - stop("still").at) / 0.4));
      if (title > 0) st.drawSprite(this.art.nest, this.phone ? box(v.x - 186, this.top(v) + 150 + this.low(v), 372, 69) : this.fit(box(224, 150, 1120, 208), v), v, { mode: "light", alpha: 0.8 * title, come: this.calm ? undefined : { how: "mist", show: clamp01(come) }, tint: [0.78, 0.88, 1], parallax: this.calm ? 0 : -9 }, s.pic);
    }
  }
}
