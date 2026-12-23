// The ring on the loading screen: a real mesh, close enough to read its plating, with a planet and the Milky Way behind.
// When the site is ready it fires, and its middle becomes the way in.

import { base } from "@/lib/content";

const WIDE = 0.12, THICK = 0.016, WALL = 0.007, SEG = 720;
type V3 = [number, number, number];
export type Pose = { eye: V3; at: V3; up: V3; fov: number };
/** Low beside the hull, the land curling away and up; then square in front of it. */
const HULL: Pose = { eye: [0.62, -1.17, 0.2], at: [-0.2, -0.62, -0.16], up: [0.1, 0.9, 0.42], fov: 46 };
const TALL: Pose = { eye: [0.6, -1.5, 0.5], at: [-0.1, -0.5, -0.1], up: [-0.3, 0.9, 0.3], fov: 62 };
const FRONT: Pose = { eye: [0, 0, 2.9], at: [0, 0, 0], up: [0, 1, 0], fov: 46 };
const TURN = 1.2, OPEN = 1.3, END = 2.6; // seconds after it fires: facing the ring, the way in opens, gone through

const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, mix = (a: V3, b: V3, t: number) => a.map((v, i) => lerp(v, b[i], t)) as V3;
const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (t * 6 - 15) + 10); };
const clamp = (x: number) => Math.max(0, Math.min(1, x));

const COMMON = `#version 300 es
precision highp float;
uniform float uTime, uLoad, uFire, uShow;
const vec3 SUN = normalize(vec3(.62, -.1, .62));
vec3 film(vec3 c) { return 1. - exp(-c * 1.35); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;

const SKY_V = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 1., 1.); }`;
const SKY_F = `${COMMON}
uniform sampler2D uSky, uPlanet; uniform vec2 uSize, uShift; uniform vec3 uX, uY, uZ, uWorld; uniform float uTan, uFar;
out vec4 o;
float star(vec3 d, float n, float rare) {
  vec3 a = abs(d); vec2 q; float face;
  if (a.z > a.x && a.z > a.y) { q = d.xy / a.z; face = d.z > 0. ? 1. : 2.; } else if (a.x > a.y) { q = d.yz / a.x; face = d.x > 0. ? 3. : 4.; } else { q = d.xz / a.y; face = d.y > 0. ? 5. : 6.; }
  q *= n; vec2 c = floor(q), f = fract(q) - .5; float h = hash(c + face * 71.3); if (h > rare) return 0.;
  vec2 at = (vec2(hash(c + 9.1 + face), hash(c + 3.7 + face)) - .5) * .7; float px = n * uTan * 2. / uSize.y, r = max(px * .8, .02 * h / rare);
  return smoothstep(r * 1.6, 0., length(f - at)) * (.25 + .75 * pow(h / rare, 6.));
}
void main() {
  vec2 p = (gl_FragCoord.xy * 2. - uSize - uShift * uSize) / uSize.y * uTan; vec3 d = normalize(uX * p.x + uY * p.y - uZ);
  // the Milky Way, tipped across the frame
  vec3 m = vec3(dot(d, vec3(0.507, 0.754, -0.417)), dot(d, vec3(-0.230, -0.349, -0.909)), dot(d, vec3(-0.831, 0.556, -0.004)));
  vec2 g = vec2(atan(m.x, m.z) / 1.9 + .55, m.y / .8 + .5);
  float edge = smoothstep(0., .16, g.x) * smoothstep(1., .84, g.x) * smoothstep(0., .2, g.y) * smoothstep(1., .8, g.y);
  vec3 way = texture(uSky, vec2(g.x, 1. - g.y)).rgb * edge; float w = dot(way, vec3(.33));
  vec3 c = vec3(.006, .009, .018) + mix(vec3(.05, .34, .4), vec3(1., .86, .6), smoothstep(.12, .5, w)) * pow(w, 1.35) * 1.5;
  c += vec3(.8, .9, 1.) * (star(d, 170., .09) * .9 + star(d, 70., .06) * 1.3 + star(d + .013, 300., .16) * .55) * (.8 + w * 2.);
  // the planet
  float b = dot(d, uWorld), s = sqrt(max(0., 1. - b * b)), R = .56, aa = uTan * 2.5 / uSize.y;
  if (b > 0.) {
    float in_ = smoothstep(R + aa, R - aa, s);
    if (in_ > 0.) {
      vec3 q = d * (b - sqrt(max(0., R * R - s * s))) - uWorld, n = normalize(q); vec3 ax = normalize(vec3(.24, .95, .18)), e = normalize(cross(ax, vec3(0., 0., 1.))), k = cross(e, ax);
      vec2 uv = vec2(atan(dot(n, e), dot(n, k)) / 6.2832 + .12 + uTime * .0006, acos(clamp(dot(n, ax), -1., 1.)) / 3.1416);
      vec3 t = textureGrad(uPlanet, uv, vec2(.0006, 0.), vec2(0., .001)).rgb; t = t * t * 1.5;
      float l = dot(n, SUN), lit = smoothstep(-.16, .75, l), rim = pow(1. - max(0., -dot(n, d)), 3.2);
      c = mix(c, t * vec3(1.08, .9, .86) * lit * 1.5 + vec3(1., .72, .55) * rim * lit * .55 + vec3(.004, .006, .012), in_);
    }
    float halo = exp(-max(0., s - R) * 26.) * (1. - in_) * smoothstep(-.35, .6, dot(normalize(d - uWorld * b), SUN)); c += vec3(1., .68, .5) * halo * .3;
  }
  c *= mix(1., .35, uFar);
  o = vec4(film(c) * uShow, 1.); o.rgb += (hash(gl_FragCoord.xy) - .5) / 255.;
}`;

const RING_V = `#version 300 es
precision highp float;
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aN; layout(location=2) in vec3 aUv; // along, across, material
uniform mat4 uCam; out vec3 vAt, vN; out vec3 vUv;
void main() { vAt = aAt; vN = aN; vUv = aUv; gl_Position = uCam * vec4(aAt, 1.); }`;
const RING_F = `${COMMON}
uniform sampler2D uLand, uHull; uniform vec3 uEye; in vec3 vAt, vN; in vec3 vUv; out vec4 o;
float lamps(vec2 q, float rare, out float on) { // windows and work lights, a pixel wide at most
  vec2 c = floor(q), f = fract(q) - .5, w = fwidth(q); float h = hash(c); on = hash(c + 5.3);
  if (h > rare) return 0.; vec2 r = max(vec2(.12, .16), w * .7), a = smoothstep(r + w * .6, r - w * .2, abs(f)); return a.x * a.y * min(1., .5 / max(w.x, w.y)) ;
}
void main() {
  vec3 V = normalize(uEye - vAt), N = normalize(vN); float u = vUv.x, v = vUv.y, l = dot(N, SUN), far = 1. - 1. / (1. + .28 * dot(uEye - vAt, uEye - vAt));
  // which part has woken: from the bottom of the ring, both ways round
  float turn = abs(fract(u + .25 + .5) - .5) * 2., woke = smoothstep(turn - .02, turn + .02, uLoad * 1.06), front = exp(-abs(turn - uLoad * 1.06) * 42.) * step(.001, uLoad) * (1. - smoothstep(.93, 1., uLoad));
  vec3 c;
  if (vUv.z < .5) { // land, under a skin of air
    vec3 t = texture(uLand, vec2(u * 7., v)).rgb; t = mix(vec3(dot(t, vec3(.3, .55, .15))), t, .86); t *= t * vec3(1.05, 1.0, .92);
    // the far side of the ring stands between this land and the sun for part of its day
    float day = smoothstep(-.3, .35, l + .25), graze = pow(1. - max(0., dot(N, V)), 3.);
    float sea = smoothstep(.02, .14, t.b - t.r), sun = pow(max(0., dot(reflect(-SUN, N), V)), 24.) * sea;
    c = t * (day * 1.9 + .035) + vec3(1., .86, .66) * sun * .7 * day;
    float edge = smoothstep(.09, 0., min(v, 1. - v)); vec3 air = vec3(.32, .62, 1.);
    c = mix(c, air * (.12 + .85 * day), clamp(graze * .62 + edge * .3, 0., .85));
  } else if (vUv.z < 1.5) { // hull
    vec2 q = vec2(u * 13., v); float h = texture(uHull, q).r;
    vec3 metal = mix(vec3(.30, .34, .33), vec3(.47, .44, .38), smoothstep(.2, .75, texture(uHull, q * vec2(.37, 1.) + .31).r));
    float sky = .16 + .3 * max(0., dot(N, normalize(vec3(.5, -.6, -.5)))), rim = pow(1. - max(0., dot(N, V)), 4.);
    c = metal * h * (.35 + h) * 2.7 * (max(0., l) * 1.55 + sky) + vec3(.5, .62, .75) * rim * .09 * (.4 + h);
    c += metal * pow(max(0., dot(normalize(SUN + V), N)), 30.) * h * .8;
    float on, a = lamps(vec2(u * 6.2832 / ${WIDE.toFixed(3)} * 120., v * 120.), .3, on) * step(.12, h) * smoothstep(.62, .8, hash(floor(vec2(u * 6.2832 / ${WIDE.toFixed(3)} * 9., v * 14.)) + 2.)), b = lamps(vec2(u * 6.2832 / ${WIDE.toFixed(3)} * 26. + .3, v * 26. + .4), .012, on);
    c += (vec3(1., .86, .62) * a * 1.5 + vec3(.35, .85, 1.) * b * 2.2) * woke * (1. - far * .5);
    float line = smoothstep(.012 + fwidth(v), .0, abs(v - .5)) + smoothstep(.006 + fwidth(v), .0, abs(abs(v - .5) - .29)); c += vec3(.2, .72, 1.) * line * (woke * .34 * step(.35, fract(u * 390.)) + front * 2.5);
  } else { // rims
    float rib = smoothstep(.12, .3, abs(fract(u * 1500.) - .5)), w = fwidth(u * 1500.); rib = mix(rib, .72, clamp(w * 1.4, 0., 1.));
    c = vec3(.40, .44, .5) * (.35 + .65 * rib) * (max(0., l) * 1.5 + .12) + vec3(.5, .62, .8) * pow(1. - max(0., dot(N, V)), 4.) * .12;
    c += vec3(.25, .78, 1.) * (woke * .16 + front * 3.) * smoothstep(.35, .5, v) * smoothstep(.65, .5, v);
  }
  c += vec3(.22, .7, 1.) * front * .5;
  float fire = smoothstep(${(TURN - 0.5).toFixed(2)}, ${OPEN.toFixed(2)}, uFire); c += vec3(.42, .82, 1.) * fire * (vUv.z < .5 ? .75 : .3) * (1. - .6 * smoothstep(${OPEN.toFixed(2)}, ${END.toFixed(2)}, uFire));
  o = vec4(film(c) * uShow, 1.);
}`;

/** The middle: first a film of light, then a hole in the canvas with the site behind it. */
const GATE_V = `#version 300 es
precision highp float;
uniform mat4 uCam; out vec2 vAt;
void main() { int i = gl_VertexID / 3, k = gl_VertexID % 3; float a = float(i + (k == 2 ? 1 : 0)) / 96. * 6.2831853; vAt = k == 0 ? vec2(0.) : vec2(cos(a), sin(a)) * 1.004; gl_Position = uCam * vec4(vAt, 0., 1.); }`;
const GATE_F = `${COMMON}
in vec2 vAt; out vec4 o;
void main() {
  float r = length(vAt), a = atan(vAt.y, vAt.x), charge = smoothstep(${(TURN - 0.55).toFixed(2)}, ${OPEN.toFixed(2)}, uFire), open = max(0., uFire - ${OPEN.toFixed(2)}) * 1.75;
  float wave = .5 + .25 * sin(a * 7. + r * 9. - uTime * 5.) + .25 * sin(a * 11. - r * 14. + uTime * 7.), wide = open * (1. + .05 * wave);
  float hole = smoothstep(wide, wide - .025, r) * step(.001, open), lip = exp(-abs(r - wide) * 15.) * step(.001, open) * (1. - smoothstep(.75, 1.15, open));
  float skin = charge * (pow(r, 5.) * .85 + pow(1. - r, 2.) * .75 * charge + .13 * wave * r * r) * (1. - smoothstep(.0, .9, open));
  vec3 c = vec3(.34, .78, 1.) * skin + vec3(.8, .95, 1.) * (lip * 1.25 + pow(skin, 2.) * .6);
  // what is already drawn is multiplied by this alpha: 0 in the hole, 1 around it. The light goes on top
  o = vec4(film(c), 1. - hole);
}`;

export class Ring {
  /** How much of the site has arrived, 0 to 1. The ring's lights come on with it. */
  load = 0;
  calm = false;
  /** Quicker for someone coming back. */
  speed = 1;
  mouse: [number, number] = [0, 0];
  /** For looking at a moment by hand. */
  hold: { fire?: number; pose?: Pose; load?: number } = {};
  private gl: WebGL2RenderingContext;
  private sky!: WebGLProgram; private ring!: WebGLProgram; private gate!: WebGLProgram;
  private mesh!: WebGLVertexArrayObject; private none!: WebGLVertexArrayObject; private count = 0;
  private tex: Record<string, WebGLTexture> = {};
  private raf = 0; private last = 0; private time = 0; private shown = 0; private fired = -1; private lag: [number, number] = [0, 0];
  private opened = false; private dead = false; private closing: { shut: (() => void) | null; home: () => void } | null = null;
  private at = new Map<string, WebGLUniformLocation | null>();

  constructor(private canvas: HTMLCanvasElement, private onOpen: () => void, private onEnd: () => void) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
  }

  async start() {
    const gl = this.gl, fast = gl.getExtension("KHR_parallel_shader_compile");
    const make = (v: string, f: string) => { const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const q = gl.createShader(t)!; gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); } gl.linkProgram(p); return p; };
    const all = [make(SKY_V, SKY_F), make(RING_V, RING_F), make(GATE_V, GATE_F)];
    [this.sky, this.ring, this.gate] = all;
    this.build();
    const pictures = Promise.all(["land", "hull", "planet", "sky"].map(async (n) => {
      // as plain pictures: Chrome refuses to hand a fetch a preload that is still arriving, but an <img> may join it
      const load = async () => { const i = new Image(); i.src = `${base}/ring/${n}.webp`; await i.decode(); return i; };
      const img = await createImageBitmap(await load().catch(load));
      if (this.dead) return;
      const t = (this.tex[n] = gl.createTexture()!), any = gl.getExtension("EXT_texture_filter_anisotropic");
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (any) gl.texParameterf(gl.TEXTURE_2D, any.TEXTURE_MAX_ANISOTROPY_EXT, 12);
      img.close();
    }));
    if (fast) while (!this.dead && all.some((p) => !gl.getProgramParameter(p, fast.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 12));
    for (const p of all) if (!this.dead && !gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)).join());
    await pictures;
    if (this.dead) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /** The site is ready: light it, turn to it, go through. */
  fire() { if (this.fired < 0) this.fired = 0; }

  /** The same way out: starts gone through, and ends beside the hull. `shut` is when the way in has closed over the site. */
  shut(shut: () => void, home: () => void) { this.closing = { shut, home }; this.fired = END; this.shown = 1; }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  private build() {
    const gl = this.gl, v: number[] = [], idx: number[] = [], H = WIDE / 2, out = 1 + THICK, top = 1 - WALL;
    // the ring cut across: from, to (radius, depth), the way it faces, material
    const cut: [number, number, number, number, number, number, number][] = [
      [1, -H, 1, H, -1, 0, 0], [out, H, out, -H, 1, 0, 1], [top, H, out, H, 0, 1, 2], [out, -H, top, -H, 0, -1, 2], [1, H, top, H, 0, -1, 2], [top, -H, 1, -H, 0, 1, 2],
    ];
    for (const [r0, z0, r1, z1, nr, nz, m] of cut) {
      const base = v.length / 9;
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        for (const [r, z, q] of [[r0, z0, 0], [r1, z1, 1]]) v.push(c * r, s * r, z, c * nr, s * nr, nz, i / SEG, q, m);
        if (i < SEG) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
      }
    }
    this.none = gl.createVertexArray()!;
    this.mesh = gl.createVertexArray()!;
    gl.bindVertexArray(this.mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    for (const i of [0, 1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    this.count = idx.length;
  }

  private u(p: WebGLProgram, n: string) { const k = `${p === this.sky ? 0 : p === this.ring ? 1 : 2}${n}`; if (!this.at.has(k)) this.at.set(k, this.gl.getUniformLocation(p, n)); return this.at.get(k)!; }

  private tick = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.shown = Math.min(1, this.shown + dt / 0.9);
    const c = this.closing;
    if (c) {
      this.fired -= dt * this.speed;
      if (this.fired <= OPEN && c.shut) { c.shut(); c.shut = null; }
      if (this.fired <= 0) { this.fired = -1; this.closing = null; c.home(); }
    } else if (this.fired >= 0) this.fired += dt * this.speed;
    const f = 1 - Math.exp(-dt * 3.5);
    this.lag = [lerp(this.lag[0], this.mouse[0], f), lerp(this.lag[1], this.mouse[1], f)];
    this.draw();
    if (this.closing) return;
    if (this.fired >= OPEN && !this.opened) { this.opened = true; this.onOpen(); }
    if (this.fired >= END) { this.onEnd(); this.destroy(); }
  };

  private draw() {
    const gl = this.gl, el = this.canvas, dpr = Math.min(devicePixelRatio || 1, Math.sqrt(2.4e6 / (innerWidth * innerHeight))), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
    const fire = this.hold.fire ?? this.fired, load = this.hold.load ?? this.load, asp = W / H, tall = clamp((1.25 - asp) / 0.6), t = this.time, still = this.calm ? 0 : 1;
    // resting: a slow drift past the hull, leaning with the visitor
    const home: Pose = this.hold.pose ?? { eye: mix(HULL.eye, TALL.eye, tall), at: mix(HULL.at, TALL.at, tall), up: mix(HULL.up, TALL.up, tall), fov: lerp(HULL.fov, TALL.fov, tall) };
    const [mx, my] = this.lag, drift = this.hold.pose ? 0 : still * Math.min(1, t / 9);
    // the picture slides aside for the menu: right on a wide screen, up on a tall one
    const side = 1 - ease(fire / TURN), shift = [lerp(0.14 + 0.42 * clamp((1.75 - asp) / 0.5), 0.1, tall) * side, lerp(0, 0.5, tall) * side];
    let eye = add(home.eye, [mx * 0.035 - 0.05 * drift, my * -0.03 + 0.02 * drift, 0.05 * drift + mx * 0.02], 1), at = add(home.at, [mx * -0.03, my * 0.02, 0], 1), up = home.up, fov = home.fov;
    if (fire > 0) {
      const turn = ease(fire / TURN), go = ease((fire - TURN * 0.8) / (END - TURN * 0.8)), fill = Math.max(1, 1.02 / asp);
      // swings out round the rim rather than through it
      eye = add(mix(eye, [mx * 0.1, my * -0.08, lerp(FRONT.eye[2] * fill, 0.72, go)], turn), [0.5, -0.3, 0.55], Math.sin(turn * Math.PI) * 0.55);
      at = mix(at, FRONT.at, ease(fire / (TURN * 0.8))); up = norm(mix(up, FRONT.up, turn)); fov = lerp(fov, FRONT.fov, turn);
    }
    const z = norm(add(eye, at, -1)), x = norm(cross(up, z)), y = cross(z, x), tan = Math.tan((fov * Math.PI) / 360), n = 0.01, r = 20, dot = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    const sx = 1 / (tan * asp), sy = 1 / tan, a = -(r + n) / (r - n), b = (-2 * r * n) / (r - n);
    const cam = [x[0] * sx, y[0] * sy, z[0] * a, -z[0], x[1] * sx, y[1] * sy, z[1] * a, -z[1], x[2] * sx, y[2] * sy, z[2] * a, -z[2], dot(x) * sx, dot(y) * sy, dot(z) * a + b, -dot(z)];
    for (let i = 0; i < 16; i += 4) { cam[i] += shift[0] * cam[i + 3]; cam[i + 1] += shift[1] * cam[i + 3]; }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const begin = (p: WebGLProgram) => { gl.useProgram(p); gl.uniform1f(this.u(p, "uTime"), t); gl.uniform1f(this.u(p, "uLoad"), load); gl.uniform1f(this.u(p, "uFire"), Math.max(0, fire)); gl.uniform1f(this.u(p, "uShow"), ease(this.shown)); };
    const bind = (p: WebGLProgram, n: string, k: string, i: number) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[k]); gl.uniform1i(this.u(p, n), i); };
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.none);
    begin(this.sky);
    bind(this.sky, "uSky", "sky", 0); bind(this.sky, "uPlanet", "planet", 1);
    gl.uniform2f(this.u(this.sky, "uSize"), W, H);
    gl.uniform2f(this.u(this.sky, "uShift"), shift[0], shift[1]);
    gl.uniform3fv(this.u(this.sky, "uX"), x); gl.uniform3fv(this.u(this.sky, "uY"), y); gl.uniform3fv(this.u(this.sky, "uZ"), z);
    gl.uniform3fv(this.u(this.sky, "uWorld"), norm(PLANET));
    gl.uniform1f(this.u(this.sky, "uTan"), tan); gl.uniform1f(this.u(this.sky, "uFar"), ease((fire - 0.5) / 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (fire > TURN - 0.6) {
      begin(this.gate);
      gl.uniformMatrix4fv(this.u(this.gate, "uCam"), false, cam);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, 288);
      gl.disable(gl.BLEND);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.mesh);
    begin(this.ring);
    bind(this.ring, "uLand", "land", 0); bind(this.ring, "uHull", "hull", 1);
    gl.uniformMatrix4fv(this.u(this.ring, "uCam"), false, cam);
    gl.uniform3fv(this.u(this.ring, "uEye"), eye);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
  }
}
const PLANET: V3 = [-0.1, 0.62, -0.78];
