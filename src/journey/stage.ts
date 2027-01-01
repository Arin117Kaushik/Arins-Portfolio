// The one full-screen canvas. Everything is measured in the footage's own pixels: a view says which part of the
// picture is on screen, sprites are placed by their four corners. The picture itself is never bent or blended.

import { Camp, CAMP } from "./camp";
import { quadToUnit, type Quad } from "./timeline";
export type { Quad };

export type View = { x: number; y: number; k: number }; // centre in picture pixels, screen pixels per picture pixel
/** `left` is where a phone's narrow window starts in the full picture; `old` is a frame being faded out. */
export type Picture = { tex: WebGLTexture; w: number; h: number; left: number; old?: { tex: WebGLTexture; left: number; mix: number } };
type RGB = [number, number, number];

export type Reveal = { kind: "all" } | { kind: "glow" | "sleep"; x: number; y: number; r: number; soft: number };

export type SceneLook = {
  gain?: number;
  hot?: { x: number; y: number; rx: number; ry: number; power: number; tint: RGB };
  light?: { x: number; y: number; r: number; tint: RGB };
  quiet?: number; // 0 as recorded, 1 dark except around the light
  glitch?: number;
  red?: number;
  /** Slowed time: how far it has spread, in picture pixels, from the thing that was pressed. */
  slow?: { x: number; y: number; r: number };
  add?: boolean; // laid over what is already there, as light
  reveal?: Reveal;
};
export type SpriteLook = {
  mode?: "paint" | "solid" | "light"; // paint takes the colour of what is under it
  alpha: number;
  tint?: RGB;
  parallax?: number;
  scan?: number;
  split?: number; // how far the inks of a poster have slipped apart
  flat?: number; // 1 is a flat ghost in the colour of the tint
  behind?: "sky" | "light"; // only over open sky, or only over the bright distance
  /** How a thing arrives, and how much of it is there. Brushed on, switched on, poured, gathered out of light, or cut in by strips. */
  come?: { how: "paint" | "neon" | "gold" | "mist" | "cut"; show: number };
};

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uA, uB; uniform float uTime, uAmp, uLeft; uniform vec2 uPic; uniform vec2 uRes, uMouse; uniform vec3 uView;
out vec4 o;
vec2 frag(){ return vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); }
vec2 toFrame(vec2 f){ return uView.xy + (f - uRes*.5)/uView.z; }
vec3 one(sampler2D t, float left, vec2 p){ float w = float(textureSize(t, 0).x); return texture(t, vec2(clamp(p.x - left, .5, w - .5), clamp(p.y, .5, uPic.y - 1.))/vec2(w, uPic.y)).rgb; } // a fading frame can be of another width
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
`;

const SCENE = COMMON + `
uniform float uGain, uQuiet, uGlitch, uRed, uHotK, uMix, uLeftB; uniform vec4 uHot; uniform vec3 uLight, uLightC, uHotC;
uniform int uRev; uniform vec4 uRevP; uniform vec3 uSlow;
vec3 pic(sampler2D t, float left, vec2 p){                       // Catmull-Rom in five taps, then a touch of the sharpness that enlarging takes away
  vec2 size = vec2(textureSize(t, 0).x, uPic.y), q = vec2(clamp(p.x - left, 1., size.x - 1.), clamp(p.y, 1., uPic.y - 1.5));
  vec2 c = floor(q - .5) + .5, f = q - c, w0 = f*(-.5 + f*(1. - .5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(.5 + f*(2. - 1.5*f)), w3 = f*f*(-.5 + .5*f);
  vec2 w12 = w1 + w2, t0 = c - 1., t3 = c + 2., t12 = c + w2/w12; t3.y = min(t3.y, uPic.y - .5); t12.y = min(t12.y, uPic.y - .5);
  vec4 s = vec4(texture(t, vec2(t12.x, t0.y)/size).rgb, 1.)*(w12.x*w0.y) + vec4(texture(t, vec2(t0.x, t12.y)/size).rgb, 1.)*(w0.x*w12.y)
    + vec4(texture(t, t12/size).rgb, 1.)*(w12.x*w12.y) + vec4(texture(t, vec2(t3.x, t12.y)/size).rgb, 1.)*(w3.x*w12.y) + vec4(texture(t, vec2(t12.x, t3.y)/size).rgb, 1.)*(w12.x*w3.y);
  vec3 m = max(s.rgb/s.a, 0.), a = one(t, left, p + vec2(1., 0.)), b = one(t, left, p - vec2(1., 0.)), d = one(t, left, p + vec2(0., 1.)), e = one(t, left, p - vec2(0., 1.));
  vec3 lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
  return clamp(m + (m - (a + b + d + e)*.25)*.45, lo, hi);       // never brighter or darker than its neighbours, so no halos
}
void main(){
  vec2 f = frag(); float a = 1.;
  if (uRev == 1) { a = 1. - smoothstep(uRevP.z*(1. - uRevP.w), uRevP.z, length(f - uRevP.xy)); if (a <= .001) discard; }
  vec2 p = toFrame(f); vec3 c;
  if (uGlitch > .001) {
    float t = floor(uTime*22.), band = floor(p.y/(14. + 70.*hash(vec2(t, 1.)))), r = hash(vec2(band, t));
    float dx = r > 1. - uGlitch*.7 ? (hash(vec2(t, band + 3.)) - .5)*uGlitch*320. : 0.; vec2 q = p + vec2(dx, 0.), s = vec2(uGlitch*10., 0.);
    c = vec3(one(uA, uLeft, q + s).r, one(uA, uLeft, q).g, one(uA, uLeft, q - s).b);
  } else c = pic(uA, uLeft, p);
  if (uMix > .001) c = mix(c, pic(uB, uLeftB, p), uMix);
  if (uRed > .001) { float l = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(l*1.5, l*.12, l*.16), uRed); }
  if (uRev == 2) {                                               // falling asleep: the colour drains, then the dark goes first, what glows and what is near the light last
    vec3 g = c*.6; float w0 = hash(f)*6.283; for (int i = 1; i < 11; i++) { float r = 5.2*sqrt(float(i)), w = w0 + float(i)*2.4; g += one(uA, uLeft, p + r*vec2(cos(w), sin(w))); }
    float d = length(f - uRevP.xy)/uRevP.w, m = dot(g, vec3(.028, .052, .014))*.62 + exp(-d*d*3.2)*.5, t = uRevP.z;
    a = smoothstep(t*1.62 - .56, t*1.62, m)*(1. - smoothstep(.72, 1., t)); if (a <= .002) discard; c = mix(c, dot(c, vec3(.3, .55, .15))*vec3(.86, .94, 1.08), smoothstep(0., .6, t)*.8)*(1. - .55*t);
  }
  if (uSlow.z > 0.) {                                            // time slows outwards from what was pressed: everything it has passed turns green and drags a copy of itself
    float d = length(p - uSlow.xy), m = 1. - smoothstep(uSlow.z - 190., uSlow.z, d), edge = exp(-pow((d - uSlow.z + 70.)/52., 2.));
    if (m > .001 || edge > .01) {
      const vec3 Y = vec3(.3, .59, .11); vec2 away = p - uSlow.xy; float near = dot(c, Y), a = dot(one(uA, uLeft, uSlow.xy + away*(1. - .022*m)), Y), b = dot(one(uA, uLeft, uSlow.xy + away*(1. - .046*m)), Y);
      vec3 g = vec3(.012, .06, .05) + vec3(.1, .62, .4)*pow(near, 1.25)*.62 + vec3(0., .36, .4)*a*a*.5 + vec3(.02, .1, .42)*b*b*.5;
      c = mix(c, g, m) + vec3(.16, .95, .78)*edge*(.14 + near*.75);
    }
  }
  vec2 l = (p - uLight.xy)/uLight.z; float near = exp(-dot(l, l)*1.6);
  c *= uGain*mix(1., near*1.1, uQuiet); c += c*uLightC*near*uQuiet;
  if (uHotK > .001) { vec2 h = (p - uHot.xy)/uHot.zw; c += uHotC*exp(-dot(h, h)*1.3)*uHotK*(.05 + c*1.1); }
  o = vec4(clamp(c, 0., 1.)*a, a);
}`;

const SPRITE = COMMON + `
uniform sampler2D uTex; uniform mat3 uH; uniform float uAlpha, uScan; uniform vec3 uTint; uniform int uMode, uBehind, uCome; uniform float uShow, uSplit, uFlat; uniform vec4 uHole;
float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  if (uMode == 3) { o = vec4(0., 0., 0., uAlpha*smoothstep(uHole.z*(1. - uHole.w), uHole.z, length(frag() - uHole.xy))); return; }
  vec2 p = toFrame(frag()), q = p - uMouse*uAmp; vec3 h = uH*vec3(q, 1.); vec2 u = h.xy/h.z;
  if (h.z <= 0. || any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.)))) discard;
  vec2 gx = dFdx(u), gy = dFdy(u); float slip = uSplit, there = 1.;
  if (uCome == 5) {                                              // a poster: torn strips jump across until they meet
    float band = floor(u.y*9. + 2.*floor(u.y*3.)), r = hash(vec2(band, 7.)), k = clamp(uShow*1.7 - r*.7, 0., 1.), rest = (1. - k)*(1. - k);
    there = step(r*.5, uShow); u.x += (r > .5 ? 1. : -1.)*rest*(.35 + r); slip += rest*.09; if (u.x < 0. || u.x > 1.) discard;
  }
  float e = 0.; if (uCome == 4) e = clamp(uShow*1.7 - abs(u.x - .5)*1.4, 0., 1.);
  vec4 t = uCome == 4 ? texture(uTex, u, (1. - e)*5.) : textureGrad(uTex, u, gx, gy); float a = uAlpha*there;
  if (slip > .0001) { t.r = textureGrad(uTex, u + vec2(slip, slip*.6), gx, gy).r; t.b = textureGrad(uTex, u - vec2(slip, slip*.6), gx, gy).b; }
  if (uFlat > 0.) t.rgb = mix(t.rgb, vec3(.5 + .5*dot(t.rgb, vec3(.3, .59, .11))), uFlat);  vec3 lit = vec3(1.);
  if (uCome == 1) a *= smoothstep(0., .14, uShow*1.14 - u.x*.5 - soft(u*vec2(34., 46.))*.32 - soft(u*vec2(7., 90.))*.18);
  else if (uCome == 2) { // one word, then the other: two tries, then it holds. Never more than three flashes
    vec2 s = vec2(textureSize(uTex, 0)); float w = s.y*2. > s.x ? step(.5, u.y) : step(.555, u.x), k = clamp(uShow*1.45 - w*.45, 0., 1.);
    a *= max(smoothstep(.06, .12, k)*(1. - smoothstep(.16, .26, k))*.55, max(smoothstep(.36, .42, k)*(1. - smoothstep(.46, .56, k))*.8, smoothstep(.66, .8, k)));
  }
  else if (uCome == 3) { float k = uShow*1.2 - u.x; a *= smoothstep(0., .05, k); lit += vec3(1.5, 1., .5)*exp(-k*k*90.)*step(uShow, .999); }
  else if (uCome == 4) a *= e*e;
  if (uBehind == 1) { vec3 c = one(uA, uLeft, p); a *= smoothstep(.30, .46, c.b)*smoothstep(-.16, -.06, c.b - c.r); }     // the open sky is the only thing this blue or this white
  else if (uBehind == 2) { // the bright distance: whatever is dark is near, and stands in front
    float l = 0.; for (int i = 0; i < 9; i++) l += dot(one(uA, uLeft, p + (vec2(i % 3, i / 3) - 1.)*2.6), vec3(.033, .066, .012));
    a *= mix(.3, 1., smoothstep(.10, .24, l));
  }
  if (uMode == 0) lit *= .12 + one(uA, uLeft, p)*1.35;
  if (uMode == 2) {
    float line = .86 + .14*sin(q.y*2.1 - uTime*5.), band = smoothstep(.985, 1., sin(u.y*3. - uTime*1.1));
    vec3 c = t.rgb*lit*uTint*mix(1., line + band*.5, uScan); o = vec4(c*a, t.a*.55*a*mix(.35, 1., uScan)); return;
  }
  o = vec4(t.rgb*lit*uTint, t.a)*a;
}`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export class Stage {
  readonly gl: WebGL2RenderingContext;
  w = 1;
  h = 1;
  time = 0;
  mouse: [number, number] = [0, 0];
  private scene: Prog;
  private sprite: Prog;
  private night: Prog;
  readonly camp: Camp;
  private blank: WebGLTexture;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.gl = gl;
    this.scene = this.build(SCENE);
    this.sprite = this.build(SPRITE);
    this.night = this.build(CAMP);
    this.camp = new Camp(gl, (src) => this.texture(src));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.blank = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  /** Hands the shader to the driver and does not wait: `finish` collects it. */
  private build(frag: string): Prog {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "p");
    gl.linkProgram(p);
    return { p, u: {} };
  }
  /** Waits without freezing the page where the browser can say when it is done. */
  private async finish({ p, u }: Prog) {
    const gl = this.gl, later = gl.getExtension("KHR_parallel_shader_compile");
    while (later && !gl.isContextLost() && !gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 25));
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join() || "shader");
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; i < n; i++) { const name = gl.getActiveUniform(p, i)!.name; u[name] = gl.getUniformLocation(p, name); }
  }
  /** The worlds first; the camp is the slowest to prepare and is only needed at the very end. */
  async prepare() {
    await Promise.all([this.finish(this.scene), this.finish(this.sprite)]);
    this.lit = this.finish(this.night).catch((e) => { console.warn("This browser cannot draw the camp, showing its links as a list.", e); this.camp.failed = true; });
  }
  lit: Promise<void> = Promise.resolve();

  resize(cssW: number, cssH: number, maxPixels: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(maxPixels / (cssW * cssH)));
    const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
    if (w === this.w && h === this.h) return;
    this.w = this.canvas.width = w;
    this.h = this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  texture(src: TexImageSource): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  clear() {
    this.gl.clearColor(0, 0, 0, 1);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  private common(pr: Prog, pic: Picture | null, view: View, amp: number) {
    const { gl } = this, u = pr.u;
    gl.useProgram(pr.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pic?.tex ?? this.blank);
    gl.uniform1i(u.uA, 0);
    gl.uniform2f(u.uPic, pic?.w ?? 1, pic?.h ?? 1);
    gl.uniform1f(u.uLeft, pic?.left ?? 0);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform2f(u.uMouse, this.mouse[0], this.mouse[1]);
    gl.uniform3f(u.uView, view.x, view.y, view.k);
    gl.uniform1f(u.uAmp, amp);
    gl.uniform1f(u.uTime, this.time);
  }

  drawScene(pic: Picture, view: View, k: SceneLook = {}) {
    const { gl } = this, u = this.scene.u, l = k.light, h = k.hot, r = k.reveal ?? { kind: "all" };
    this.common(this.scene, pic, view, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pic.old?.tex ?? this.blank);
    gl.uniform1i(u.uB, 1);
    gl.uniform1f(u.uMix, pic.old?.mix ?? 0);
    gl.uniform1f(u.uLeftB, pic.old?.left ?? 0);
    gl.uniform1f(u.uGain, k.gain ?? 1);
    gl.uniform1f(u.uQuiet, k.quiet ?? 0);
    gl.uniform1f(u.uGlitch, k.glitch ?? 0);
    gl.uniform1f(u.uRed, k.red ?? 0);
    gl.uniform3f(u.uLight, l?.x ?? 0, l?.y ?? 0, l?.r ?? 1);
    gl.uniform3fv(u.uLightC, l?.tint ?? [0, 0, 0]);
    gl.uniform4f(u.uHot, h?.x ?? 0, h?.y ?? 0, h?.rx ?? 1, h?.ry ?? 1);
    gl.uniform3fv(u.uHotC, h?.tint ?? [1, 1, 1]);
    gl.uniform1f(u.uHotK, h?.power ?? 0);
    gl.uniform3f(u.uSlow, k.slow?.x ?? 0, k.slow?.y ?? 0, k.slow?.r ?? 0);
    gl.uniform1i(u.uRev, r.kind === "glow" ? 1 : r.kind === "sleep" ? 2 : 0);
    if (r.kind !== "all") gl.uniform4f(u.uRevP, r.x, r.y, r.r, r.soft);
    if (k.add) gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (k.add) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  drawSprite(tex: WebGLTexture, quad: Quad, view: View, k: SpriteLook, pic: Picture | null = null) {
    if (k.alpha <= 0.003) return;
    const { gl } = this, amp = k.parallax ?? 0;
    // only touch the pixels the sprite can reach
    const sx = [0, 2, 4, 6].map((i) => (quad[i] - view.x) * view.k + this.w / 2), sy = [1, 3, 5, 7].map((i) => (quad[i] - view.y) * view.k + this.h / 2), pad = Math.abs(amp) * view.k + 2;
    const x0 = Math.max(0, Math.floor(Math.min(...sx) - pad)), x1 = Math.min(this.w, Math.ceil(Math.max(...sx) + pad)), y0 = Math.max(0, Math.floor(Math.min(...sy) - pad)), y1 = Math.min(this.h, Math.ceil(Math.max(...sy) + pad));
    if (x1 <= x0 || y1 <= y0) return;
    this.common(this.sprite, pic, view, amp);
    const u = this.sprite.u;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.uTex, 2);
    gl.uniformMatrix3fv(u.uH, true, quadToUnit(quad));
    gl.uniform1f(u.uAlpha, k.alpha);
    gl.uniform1i(u.uBehind, !pic || !k.behind ? 0 : k.behind === "sky" ? 1 : 2);
    gl.uniform1f(u.uScan, k.scan ?? 0);
    gl.uniform3fv(u.uTint, k.tint ?? [1, 1, 1]);
    gl.uniform1i(u.uCome, k.come && k.come.show < 1 ? { paint: 1, neon: 2, gold: 3, mist: 4, cut: 5 }[k.come.how] : 0);
    gl.uniform1f(u.uShow, k.come?.show ?? 1);
    gl.uniform1f(u.uSplit, k.split ?? 0);
    gl.uniform1f(u.uFlat, k.flat ?? 0);
    gl.uniform1i(u.uMode, { paint: 0, solid: 1, light: 2 }[k.mode ?? "solid"]);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, this.h - y1, x1 - x0, y1 - y0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Dark over everything but a soft round window. */
  drawNight(x: number, y: number, r: number, alpha = 1) {
    const { gl } = this, u = this.sprite.u;
    this.common(this.sprite, null, { x: 0, y: 0, k: 1 }, 0);
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform4f(u.uHole, x, y, Math.max(0.01, r), 0.55);
    gl.uniform1i(u.uMode, 3);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** The night camp: `come` is how much of it has come up out of the dark, `warm` how far the fire is lit. */
  drawCamp(come: number, warm: number) {
    const { gl } = this, u = this.night.u;
    if (!u.uRes) return;
    gl.useProgram(this.night.p);
    if (!this.camp.set(u, this.w, this.h)) return;
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform2f(u.uMouse, this.mouse[0], this.mouse[1]);
    gl.uniform1f(u.uTime, this.time % 1000);
    gl.uniform1f(u.uCome, come);
    gl.uniform1f(u.uWarm, warm);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
