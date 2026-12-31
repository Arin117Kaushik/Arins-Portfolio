// The night camp. The place is rendered once, one light at a time (the sky and the ring we stand on, moonlight, three
// places in the flame) and put together here: the flame is real footage, and its own brightness is what lights the rocks.
// The links are constellations, drawn by the page over the open sky.

type P = [number, number];
/** Where the constellations go, in the page's pixels. */
export type Places = P[] | null;
type Shot = { res: P; fire: P; tip: P; names: P[] };
/** All in parts of the picture. The names keep clear of the ring. */
const SHOTS: Record<"desk" | "phone", Shot> = {
  desk: { res: [2880, 1800], fire: [0.5, 0.8811], tip: [0.5, 0.7414], names: [[0.23, 0.5], [0.345, 0.405], [0.675, 0.41], [0.785, 0.505], [0.355, 0.585]] },
  phone: { res: [1200, 2100], fire: [0.5, 0.7819], tip: [0.5, 0.6618], names: [[0.24, 0.175], [0.275, 0.275], [0.82, 0.275], [0.81, 0.175], [0.265, 0.39]] },
};
const PICTURES = ["sky", "night", "fire", "share"] as const;

export const CAMP = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D uSky, uNight, uFire, uShare, uFlame; uniform vec2 uRes, uMouse; uniform vec4 uView, uBox; uniform float uTime, uCome, uWarm, uDepth;
float h1(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1,0)), f.x), mix(h1(i + vec2(0,1)), h1(i + vec2(1,1)), f.x), f.y); }
vec3 dec(vec3 e){ e = pow(e, vec3(2.2)); return e/max(1. - e, .004); }
float lum(vec3 c){ return dot(c, vec3(.35, .5, .15)); }
vec3 film(vec3 x){ return clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); }
float level(vec2 q, float mean){ return mix(1., pow(lum(textureLod(uFlame, q, 6.).rgb), 1.6)/mean, .55); }
float spark(vec2 at, vec2 p, float r){ return exp(-dot(at - p, at - p)/(r*r)); }
void main(){
  vec2 f = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 s = f/uRes, uv = mix(uView.xy, uView.zw, s), asp = vec2(uRes.x/uRes.y, 1.), k = (uView.zw - uView.xy)/uRes; // k: picture per screen pixel
  // the air shakes over the fire
  vec2 b = (uv - uBox.xy)/(uBox.zw - uBox.xy), away = b - vec2(.5, -.1); float heat = exp(-dot(away*vec2(2.2, 1.5), away*vec2(2.2, 1.5)))*uWarm;
  vec2 shake = (vec2(n2(vec2(uv.x*90., uv.y*50. + uTime*2.6)), n2(vec2(uv.x*80. + 9., uv.y*46. + uTime*2.2))) - .5)*heat*.0028;
  // near things move more than far ones
  float z = texture(uShare, uv).b; z *= z; vec2 lean = uMouse*vec2(.016, .009), at = uv + lean*(z - uDepth); z = texture(uShare, at).b; z *= z; at = uv + lean*(z - uDepth);
  at = clamp(at + shake*smoothstep(uDepth, uDepth*.6, z), .0005, .9995);
  vec4 night = texture(uNight, at); vec3 fire = dec(texture(uFire, at).rgb); vec2 sh = texture(uShare, at).rg;
  vec2 st = clamp(uv - lean*uDepth*1.15 + shake, .0005, .9995); vec4 sky = texture(uSky, st); vec3 c = dec(sky.rgb);
  float star = smoothstep(.05, .35, lum(c))*(1. - sky.a); c *= 1. + star*(1.1*n2(st*vec2(900., 700.) + uTime*1.7) - .5);
  // the flame lights its own surroundings
  vec3 lv = vec3(level(vec2(.36, .70), .376), level(vec2(.60, .70), .230), level(vec2(.46, .34), .108)); lv = clamp(lv, .55, 1.5);
  float mist = n2(vec2(uv.x*5. - uTime*.05, uv.y*13. + 3.))*n2(vec2(uv.x*11. + uTime*.08, uv.y*21.)), blaze = dot(lv, vec3(.3, .3, .4))*uWarm;
  vec3 land = dec(night.rgb) + fire*(sh.r*lv.x + sh.g*lv.y + (1. - sh.r - sh.g)*lv.z)*uWarm;
  float far = smoothstep(.10, .012, z); land += (vec3(.006, .011, .021) + vec3(.030, .012, .004)*blaze*exp(-pow(abs(uv.x - .5)*4., 2.)))*mist*far*exp(-pow((uv.y - uBox.y)/.05, 2.));
  c = mix(c, land, night.a);
  // the flame itself, behind whatever stands nearer
  if (uWarm > .001) {
    float front = smoothstep(uDepth*1.10, uDepth*1.22, z)*night.a; vec2 fb = vec2(b.x + uMouse.x*.004, b.y); vec3 fl = vec3(0.);
    if (all(greaterThan(fb, vec2(0.))) && all(lessThan(fb, vec2(1.)))) { fl = pow(texture(uFlame, fb).rgb, vec3(2.2)); fl *= smoothstep(0., .1, fb.y)*smoothstep(1., .94, fb.y)*smoothstep(0., .08, fb.x)*smoothstep(1., .92, fb.x); }
    c += fl*vec3(2.1, 1.75, 1.35)*(1. - front)*uWarm;
    vec3 bloom = vec3(0.); vec2 q = clamp(fb, vec2(.04), vec2(.96)); float off = length((fb - q)*vec2(1., 1.)); bloom = (pow(textureLod(uFlame, q, 4.5).rgb, vec3(1.8))*.10 + pow(textureLod(uFlame, q, 6.).rgb, vec3(1.6))*.12)*exp(-off*7.);
    c += (bloom + vec3(1., .40, .11)*(.060*exp(-length((b - vec2(.5, .62))*vec2(1., .8))*2.1) + .012*exp(-length((b - vec2(.5, .6)))*.62))*blaze)*uWarm;
    // sparks, riding up on the heat
    vec2 px = f, F = (mix(uBox.xy, uBox.zw, vec2(.48, .80)) - uView.xy)/(uView.zw - uView.xy)*uRes; float H = (uBox.w - uBox.y)/(uView.w - uView.y)*uRes.y, r = max(1., uRes.y/900.)*1.15; float sp = 0.;
    for (int i = 0; i < 13; i++) { float id = float(i), life = 2.2 + 2.6*h1(vec2(id, 1.)), t = uTime/life + h1(vec2(id, 2.)), n = floor(t), e = fract(t), g = h1(vec2(id, n)); if (g < .25) continue;
      vec2 p = F + vec2((g - .6)*.30 + (n2(vec2(e*5. + id*9., n)) - .5)*.55*e, -e*(.65 + 1.25*h1(vec2(id, n + 5.))) + .05)*H; sp += spark(px, p, r*(1.2 - .5*e))*smoothstep(0., .06, e)*pow(1. - e, 1.4)*(.6 + .6*n2(vec2(uTime*16., id))); }
    c += vec3(1., .46, .13)*sp*2.4*uWarm;
  }
  vec2 v = s - .5; c *= (1. - dot(v, v)*.42)*uCome; if (uRes.x < uRes.y*.95) c *= 1. - smoothstep(.88, .945, uv.y)*.97; c = pow(film(c*.95), vec3(1./2.2)); c += (h1(f + fract(uTime)*91.) - .5)/128.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

/** The pictures, the flame and where everything is on screen. The drawing itself is done by the stage. */
export class Camp {
  /** Pictures in, 0 to 1. `ready` once it can be shown; `failed` if it never will be. */
  progress = 0;
  /** 1 on the way in, 0 once there. */
  up = 0;
  ready = false;
  failed = false;
  private drawn = false;
  private asked: "desk" | "phone" | null = null;
  private shape: "desk" | "phone" | null = null; // the one on screen, which stays until the other is in
  private tex: Partial<Record<(typeof PICTURES)[number], WebGLTexture>> = {};
  private flame: WebGLTexture | null = null;
  private film: HTMLVideoElement | null = null;
  private shown = -1;
  private view: [number, number, number, number] = [0, 0, 1, 1];

  constructor(private gl: WebGL2RenderingContext, private make: (src: TexImageSource) => WebGLTexture) {}

  /** Fetches the camp for this window. Safe to call again; a window turned on its side fetches the other picture. */
  load(w: number, h: number) {
    const shape = w / h < 0.95 ? "phone" : "desk";
    if (shape === this.asked) return;
    this.asked = shape;
    this.failed = false;
    this.progress = 0;
    const old = Object.values(this.tex), tex: Camp["tex"] = {};
    const pictures = PICTURES.map(async (n) => {
      const get = async () => { const r = await fetch(`/camp/${shape}-${n}.webp`); if (!r.ok) throw new Error(n); return createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }); };
      const img = await get().catch(get);
      await new Promise((r) => setTimeout(r)); // one at a time: handing over a big picture takes a moment
      if (this.asked !== shape) return img.close();
      this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      tex[n] = this.make(img);
      this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      img.close();
      this.progress += 0.2;
    });
    Promise.all([...pictures, this.kindle()]).then(() => {
      if (this.asked !== shape) return;
      for (const t of old) this.gl.deleteTexture(t);
      this.tex = tex;
      this.shape = shape;
      this.progress = 1;
      this.ready = true;
    }, () => { if (this.asked === shape) this.failed = !this.ready; });
  }

  private async kindle() {
    if (this.film) return;
    const v = (this.film = document.createElement("video"));
    v.muted = v.loop = v.playsInline = true;
    v.preload = "auto";
    v.src = "/camp/flame.mp4";
    await new Promise<void>((ok, no) => { v.onloadeddata = () => ok(); v.onerror = () => no(new Error("flame")); setTimeout(() => no(new Error("flame")), 20000); v.load(); }).catch((e) => { this.film = null; throw e; });
    this.flame = this.make(v);
  }

  /** Which part of the picture is on screen, as left, top, right, bottom. */
  private frame(w: number, h: number): Camp["view"] { // on arrival the eyes are a little up in the sky, and come down to the fire
    const [l, t, r, b] = this.rest(w, h), up = this.up, mx = (r - l) * 0.03 * up, my = (b - t) * 0.06 * up, y = Math.max(0, t - 0.05 * up);
    return [l + mx, y, r - mx, y + b - t - my];
  }
  private rest(w: number, h: number): Camp["view"] {
    const [rw, rh] = SHOTS[this.shape!].res, a = w / h, tall = this.shape === "phone", base = tall ? 0.94 : 1; // the sand ends just below that; a phone sees it fade out instead
    if (a * rh > rw) { return [0, Math.max(0, base - rw / a / rh), 1, Math.max(base, rw / a / rh)]; }
    const u = Math.max(tall ? 0.7 : 0.78, (a * rh) / rw); // a squarish window squeezes the picture a little rather than losing a name
    return [0.5 - u / 2, 0, 0.5 + u / 2, 1];
  }
  private put([x, y]: P, w: number, h: number): P { const v = this.view; return [((x - v[0]) / (v[2] - v[0])) * w, ((y - v[1]) / (v[3] - v[1])) * h]; }

  /** Where the light lands: the heart of the fire, in the canvas's own pixels. */
  heart(w: number, h: number): P { if (!this.shape) return [w / 2, h * 0.7]; this.view = this.frame(w, h); const s = SHOTS[this.shape]; return this.put([s.fire[0], s.fire[1] * 0.72 + s.tip[1] * 0.28], w, h); }
  places(w: number, h: number): Places {
    if (!this.shape || !this.drawn) return null;
    this.view = this.frame(w, h);
    const at = SHOTS[this.shape].names.map((p) => this.put(p, w, h)), down = Math.max(0, 150 - Math.min(...at.map((p) => p[1]))); // never under the menu
    return at.map(([x, y]) => [x, y + down]);
  }

  sleep() { this.film?.pause(); }
  /** Sets everything the picture needs and says whether there is anything to draw. */
  set(u: Record<string, WebGLUniformLocation | null>, w: number, h: number) {
    const { gl, film, flame } = this;
    this.drawn = this.ready && !!film && !!flame;
    if (!this.drawn || !this.shape || !film || !flame) return false;
    if (film.paused) film.play().catch(() => {});
    this.view = this.frame(w, h);
    const s = SHOTS[this.shape], [rw, rh] = s.res, H = (s.fire[1] - s.tip[1]) * 1.14, W = (H * (940 / 996) * rh) / rw, x = s.fire[0] - 0.49 * W, y = s.fire[1] + H * 0.075 - H;
    PICTURES.forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[n]!); gl.uniform1i(u[`u${n[0].toUpperCase()}${n.slice(1)}`], i); });
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, flame);
    if (film.currentTime !== this.shown && film.readyState > 1) { this.shown = film.currentTime; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.uniform1i(u.uFlame, 5);
    gl.uniform4f(u.uView, ...this.view);
    gl.uniform4f(u.uBox, x, y, x + W, y + H);
    gl.uniform1f(u.uDepth, this.shape === "desk" ? DEPTH.desk : DEPTH.phone);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }
}
/** How near the fire is, in the depth picture's own scale (2 / metres). */
const DEPTH = { desk: 2 / 8.4, phone: 2 / 8 };
