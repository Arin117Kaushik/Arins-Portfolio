// The one full-screen canvas. Everything is measured in the footage's own pixels: a view says which part of the
// picture is on screen, sprites are placed by their four corners. The picture itself is never bent or blended.

import { quadToUnit, type Quad } from "./timeline";
export type { Quad };

export type View = { x: number; y: number; k: number }; // centre in picture pixels, screen pixels per picture pixel
/** `left` is where a phone's narrow window starts in the full picture; `old` is a frame being faded out. */
export type Picture = { tex: WebGLTexture; w: number; h: number; left: number; old?: { tex: WebGLTexture; left: number; mix: number } };
type RGB = [number, number, number];

export type Reveal = { kind: "all" } | { kind: "glow"; x: number; y: number; r: number; soft: number };

export type SceneLook = {
  gain?: number;
  hot?: { x: number; y: number; rx: number; ry: number; power: number; tint: RGB };
  light?: { x: number; y: number; r: number; tint: RGB };
  quiet?: number; // 0 as recorded, 1 dark except around the light
  glitch?: number;
  red?: number;
  add?: boolean; // laid over what is already there, as light
  reveal?: Reveal;
};
export type SpriteLook = {
  mode?: "paint" | "solid" | "light"; // paint takes the colour of what is under it
  alpha: number;
  tint?: RGB;
  parallax?: number;
  scan?: number;
  behind?: "sky" | "light"; // only over open sky, or only over the bright distance
  /** How a title arrives, and how much of it is there. Brushed on, switched on, poured, or gathered out of light. */
  come?: { how: "paint" | "neon" | "gold" | "mist"; show: number };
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
uniform int uRev; uniform vec4 uRevP;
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
  vec2 l = (p - uLight.xy)/uLight.z; float near = exp(-dot(l, l)*1.6);
  c *= uGain*mix(1., near*1.1, uQuiet); c += c*uLightC*near*uQuiet;
  if (uHotK > .001) { vec2 h = (p - uHot.xy)/uHot.zw; c += uHotC*exp(-dot(h, h)*1.3)*uHotK*(.05 + c*1.1); }
  o = vec4(clamp(c, 0., 1.)*a, a);
}`;

const SPRITE = COMMON + `
uniform sampler2D uTex; uniform mat3 uH; uniform float uAlpha, uScan; uniform vec3 uTint; uniform int uMode, uBehind, uCome; uniform float uShow; uniform vec4 uHole;
float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  if (uMode == 3) { o = vec4(0., 0., 0., uAlpha*smoothstep(uHole.z*(1. - uHole.w), uHole.z, length(frag() - uHole.xy))); return; }
  vec2 p = toFrame(frag()), q = p - uMouse*uAmp; vec3 h = uH*vec3(q, 1.); vec2 u = h.xy/h.z;
  if (h.z <= 0. || any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.)))) discard;
  float e = 0.; if (uCome == 4) e = clamp(uShow*1.7 - abs(u.x - .5)*1.4, 0., 1.);
  vec4 t = uCome == 4 ? texture(uTex, u, (1. - e)*5.) : texture(uTex, u); float a = uAlpha; vec3 lit = vec3(1.);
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

const FIRE = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uRes, uMouse; uniform float uTime, uTop, uSoft, uWarm;
float h1(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1,0)), f.x), mix(h1(i + vec2(0,1)), h1(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a*n2(p); p = mat2(1.6, 1.2, -1.2, 1.6)*p; a *= .5; } return v; }
float ridge(float x, float s, float a){ return (fbm(vec2(x*s, 3.7*s)) - .5)*a; }
float pine(vec2 p, float s){ float c = floor(p.x*s), r = h1(vec2(c, s)), x = fract(p.x*s) - .5 - (r - .5)*.35, y = p.y*s/(.9 + r*1.5); if (y < 0.) return 1.; if (y > 1.) return 0.;
  float tier = fract(y*7.), w = (1. - y)*.36*(.62 + .5*(1. - tier)); return smoothstep(.02, -.02, abs(x + (n2(p*s*22.) - .5)*.05) - w); }
void main(){
  vec2 f = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); float a = smoothstep(uTop - uSoft, uTop + uSoft, f.y); if (a < .002) discard;
  vec2 u = (f - vec2(uRes.x*.5, uTop + uRes.y*.5))/uRes.y; u.y = -u.y;                 // y up, height 1
  float asp = uRes.x/uRes.y, fx = asp > 1. ? .30 : 0., fl = .93 + .07*n2(vec2(uTime*5., 1.)) + .05*sin(uTime*11.);
  vec2 m = uMouse; vec3 c;
  vec2 s = u + m*vec2(.004, -.004);
  c = mix(vec3(.030,.046,.092), vec3(.004,.007,.020), smoothstep(-.12, .5, s.y));
  c += vec3(.10,.055,.035)*exp(-pow((s.y + .10)*5.5, 2.));
  float mw = fbm(vec2(s.x*1.4 + s.y*1.9, s.y*1.6 - s.x*.7)*2.2), band = exp(-pow((s.y*.82 - s.x*.52 - .22)*3.6, 2.)); c += vec3(.055,.062,.10)*band*smoothstep(.35, .8, mw);
  for (int i = 0; i < 3; i++) { float g = 62. + float(i)*74.; vec2 q = s*g, id = floor(q); float r = h1(id + float(i)*17.); if (r > .952 - band*.05) { vec2 off = vec2(h1(id + 3.), h1(id + 7.))*.6 + .2; float dd = length(fract(q) - off);
    float tw = .72 + .28*sin(uTime*(.6 + r*2.) + r*90.); c += mix(vec3(.75,.84,1.), vec3(1.,.87,.70), h1(id + 9.))*smoothstep(.16, .0, dd)*tw*(1.05 - float(i)*.25)*smoothstep(-.05, .22, s.y); } }
  float hz = -.155; vec2 g = u + m*vec2(.009, -.006);
  float far = hz + .115 + ridge(g.x + 4., 2.1, .22); c = mix(c, vec3(.018,.026,.050), smoothstep(-.0015, .0015, far - g.y));
  vec2 mm = u + m*vec2(.018, -.010); float base2 = hz + .015 + ridge(mm.x + 9., 3.1, .05); float t2 = pine(vec2(mm.x + 7., mm.y - base2), 11.); c = mix(c, vec3(.0085,.012,.021), max(t2, step(mm.y, base2)));
  vec2 nn = u + m*vec2(.034, -.018); float edge = smoothstep(.20, .95, abs(nn.x - fx*.2)/max(asp*.5, .4)), base3 = hz - .02 + edge*.03; float t3 = pine(vec2(nn.x*.8 + 3., (nn.y - base3)/(.35 + edge*1.5)), 4.6); 
  vec2 F = vec2(fx, -.285) + m*vec2(.030, -.016); float df = length((u - F)*vec2(1., 1.5));
  vec3 warm = vec3(1.,.47,.16); vec3 tree = vec3(.004,.006,.010) + warm*.05*fl*uWarm*exp(-abs(u.x - F.x)*2.6)*smoothstep(.35, -.1, u.y - hz)*n2(nn*vec2(90., 30.)); c = mix(c, tree, max(t3, step(nn.y, base3)));
  if (u.y < hz - .02) {                                                                 // ground, lit from the fire
    float z = .16/(hz + .06 - u.y); vec2 w = vec2((u.x - F.x)*z*5., z*7.); float gr = fbm(w*3.) , fine = n2(vec2(u.x*220., u.y*560.)*.6);
    vec3 soil = mix(vec3(.17,.115,.075), vec3(.30,.215,.145), gr)*(.62 + .55*fine); float li = 1./(1. + pow(length((u - F + vec2(0., .035))*vec2(1., 2.7))*7.2, 2.2));
    vec3 gc = soil*(warm*li*2.7*fl*uWarm + vec3(.030,.044,.080)); c = mix(c, gc, smoothstep(hz - .02, hz - .05, u.y));
  }
  // stones round the fire
  for (int i = 0; i < 11; i++) { float t = float(i)/11.*6.2832, back = sin(t); vec2 sp = F + vec2(cos(t)*.108, back*.026 - .040); float r = .0165 + .006*h1(vec2(float(i), 2.)); vec2 q = (u - sp)/vec2(r*1.35, r); float e = length(q) + (n2(u*60. + float(i)*5.) - .5)*.28;
    if (e < 1.) { vec2 to = normalize(F + vec2(0., .02) - sp); float li = max(dot(normalize(q + .001), to), 0.); vec3 st = vec3(.055,.048,.045)*(.5 + n2(u*170.)) + warm*(.05 + .75*li*li)*fl*uWarm*(back > 0. ? .8 : .42)*(.45 + .55*n2(u*110.)); c = mix(c, st, smoothstep(1., .90, e)); } }
  // a fallen trunk to sit on
  { vec2 A = F + vec2(-.335, -.105), B = F + vec2(-.150, -.072), b = u - A, d0 = B - A; float al = clamp(dot(b, d0)/dot(d0, d0), 0., 1.); vec2 n0 = b - d0*al; float R = .030, e = length(n0)/R; float sh = smoothstep(.075, .0, length((u - (A + B)*.5 + vec2(.01, .034))*vec2(.36, 1.6))); c *= 1. - sh*.6;
    if (e < 1.) { float h0 = n0.y/R, bark = n2(vec2(al*34., h0*5.))*.6 + n2(vec2(al*120., h0*13.))*.4, li = (.12 + .88*al)*(.25 + .75*smoothstep(-.7, .8, h0 + al*.4)); vec3 lc = mix(vec3(.030,.020,.016), vec3(.155,.096,.062), bark)*(.16 + 0.) + vec3(.34,.20,.115)*warm*bark*li*2.3*fl*uWarm;
      vec2 ce = (u - B)/vec2(R*.62, R); float r0 = length(ce); if (r0 < 1.) { float ring = .86 + .07*sin(r0*34. + n2(u*70.)*5.) - .30*smoothstep(.80, .95, r0) - .22*n2(u*130.); lc = vec3(.46,.33,.23)*(warm*.95 + .06)*ring*fl*uWarm + .012; } c = mix(c, lc, smoothstep(1., .92, e)); } }
  // logs
  for (int i = 0; i < 4; i++) { float an = (float(i) - 1.5)*.52, si = float(i) - 1.5; vec2 b = u - (F + vec2(-si*.028, -.032)); vec2 dir = normalize(vec2(si*.55, 1.)); float al = dot(b, dir), ac = b.x*dir.y - b.y*dir.x; float L = .088;
    if (al > 0. && al < L && abs(ac) < .0098) { float bark = n2(vec2(ac*420., al*80. + float(i)*9.)); vec3 lc = mix(vec3(.035,.022,.016), vec3(.11,.065,.04), bark); float em = smoothstep(.62, .15, al/L)*smoothstep(.35, .8, n2(vec2(ac*300., al*160. - uTime*.25) + float(i))); lc += vec3(1.,.28,.05)*em*1.5*fl*uWarm + warm*.10*(1. - abs(ac)/.0098)*uWarm; c = mix(c, lc, smoothstep(.0098, .0082, abs(ac))); } }
  // flame
  vec2 q = (u - F - vec2(0., -.028))/vec2(.105, .245); if (abs(q.x) < 1.3 && q.y > -.12 && q.y < 1.4) {
    float y = clamp(q.y, 0., 1.4), sway = (n2(vec2(y*1.6 - uTime*1.7, uTime*.45)) - .5)*.62*y + m.x*.05*y; float nz = fbm(vec2(q.x*2.2 + sway, y*2.0 - uTime*1.75)); float nz2 = fbm(vec2(q.x*5.1 - sway, y*3.6 - uTime*2.7) + 9.);
    float w = .72*pow(max(1. - y*.84, 0.), .70)*smoothstep(-.14, .16, q.y) + .10*sin(q.x*9. + uTime*3.1)*y*(1. - y); float body = w - abs(q.x + sway) - (nz - .42)*(.30 + y*.82) - (nz2 - .5)*.26*y; float k = smoothstep(0., .34, body)*smoothstep(-.10, .02, q.y)*smoothstep(1.22, .82, q.y + (nz2 - .5)*.7);
    vec3 fc = mix(vec3(.80,.13,.015), vec3(1.,.46,.07), smoothstep(.08, .52, k)); fc = mix(fc, vec3(1.,.83,.42), smoothstep(.52, .96, k*(1.12 - y*.55))); float al = smoothstep(.0, .38, k); c = mix(c, fc*1.12, al*uWarm); }
  c += warm*(.20*exp(-df*7.5) + .055*exp(-df*2.3))*fl*uWarm;
  vec2 v = f/uRes - .5; c *= 1. - dot(v, v)*.35; c += (h1(f + fract(uTime)*91.) - .5)/220.;
  o = vec4(clamp(c, 0., 1.)*a, a);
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
  private fire: Prog;
  private blank: WebGLTexture;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.gl = gl;
    this.scene = this.build(SCENE);
    this.sprite = this.build(SPRITE);
    this.fire = this.build(FIRE);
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
  /** The worlds first; the fire is the slowest to prepare and is only needed at the very end. */
  async prepare() {
    await Promise.all([this.finish(this.scene), this.finish(this.sprite)]);
    this.lit = this.finish(this.fire).then(() => { this.drawFire(0, 0, 0); });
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
    gl.uniform1i(u.uRev, r.kind === "glow" ? 1 : 0);
    if (r.kind === "glow") gl.uniform4f(u.uRevP, r.x, r.y, r.r, r.soft);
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
    gl.uniform1i(u.uCome, k.come && k.come.show < 1 ? { paint: 1, neon: 2, gold: 3, mist: 4 }[k.come.how] : 0);
    gl.uniform1f(u.uShow, k.come?.show ?? 1);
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

  /** The night camp. `top` is where its frame starts on screen, so the camera can tilt down into it. */
  drawFire(top: number, softEdge: number, warm: number) {
    const { gl } = this;
    const u = this.fire.u;
    if (!u.uRes) return;
    gl.useProgram(this.fire.p);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform2f(u.uMouse, this.mouse[0], this.mouse[1]);
    gl.uniform1f(u.uTime, this.time % 1000);
    gl.uniform1f(u.uTop, top);
    gl.uniform1f(u.uSoft, softEdge);
    gl.uniform1f(u.uWarm, warm);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
