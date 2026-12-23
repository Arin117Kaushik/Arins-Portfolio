// Footage without a <video> element: WebCodecs decodes a stream with a key frame every GOP frames and each decoded
// frame is copied to a texture, so the film can run on, run back or loop and never waits for a seek.

export type Film = { frames: number; w: number; h: number; src?: number[]; scroll?: number[]; pool?: number };
export type Slot = { tex: WebGLTexture; frame: number; fresh: boolean };

export const FPS = 60;
export const GOP = 12;
const HEADER = 12, POOL = 34, AHEAD = 10;

export class Player {
  private chunks: { off: number; size: number; of?: Uint8Array }[] = [];
  private bytes: Uint8Array | null = null;
  private dec: VideoDecoder | null = null;
  private pool: Slot[] = [];
  private cursor = 0; // next chunk to feed when running on
  private keyed = true; // the decoder needs a key frame next
  private pending = new Set<number>();
  private epoch = 0;
  private want = 0;
  private dir = 1;
  private loop = false;
  private codec = "";
  private got = 0;
  private reached = -1;
  loaded = 0;
  ready = false;
  failed = false;

  constructor(private gl: WebGL2RenderingContext, readonly film: Film) {}

  /** File layout: "FRMS", u32 count, u32 codecLength, codec string, u32 sizes[count], data. Plays while it downloads. */
  async load(url: string, signal?: AbortSignal) {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok || !res.body) throw new Error(`${url} ${res.status}`);
      const total = Number(res.headers.get("content-length")) || 0;
      let buf = new Uint8Array(total || 1 << 20);
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (this.got + value.length > buf.length) {
          const bigger = new Uint8Array(Math.max(buf.length * 2, this.got + value.length));
          bigger.set(buf);
          buf = bigger;
          if (this.bytes) this.bytes = buf;
        }
        buf.set(value, this.got);
        this.got += value.length;
        if (total) this.loaded = Math.min(0.999, this.got / total);
        if (!this.chunks.length) this.readHeader(buf);
      }
      if (!this.chunks.length) throw new Error(`${url} is empty`);
      this.loaded = 1;
    } catch (e) {
      if (signal?.aborted) return;
      this.failed = true;
      console.warn("Footage unavailable, showing a still instead.", e);
    }
  }

  private readHeader(buf: Uint8Array) {
    if (this.got < HEADER) return;
    const v = new DataView(buf.buffer), count = v.getUint32(4, true), cl = v.getUint32(8, true);
    let head = HEADER + cl, off = head + count * 4;
    if (this.got < off) return;
    this.codec = new TextDecoder().decode(buf.subarray(HEADER, head));
    for (let i = 0; i < count; i++, head += 4) { const size = v.getUint32(head, true); this.chunks.push({ off, size }); off += size; }
    this.bytes = buf;
  }

  private grown = false;
  /** Adds a second file, cut the same way, to the end of the film. */
  async more(url: string, signal?: AbortSignal) {
    if (this.grown || this.loaded !== 1) return;
    this.grown = true;
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      const of = new Uint8Array(await res.arrayBuffer()), v = new DataView(of.buffer), count = v.getUint32(4, true);
      let head = HEADER + v.getUint32(8, true), off = head + count * 4;
      for (let i = 0; i < count; i++, head += 4) { const size = v.getUint32(head, true); this.chunks.push({ off, size, of }); off += size; }
      this.long = true;
    } catch (e) { if (!signal?.aborted) { this.grown = false; console.warn("The walk back is unavailable.", e); } }
  }
  /** Has the second file arrived? */
  long = false;

  /** The last frame whose data has arrived. */
  get reach() {
    if (this.loaded === 1) return this.chunks.length - 1;
    while (this.reached + 1 < this.chunks.length && this.chunks[this.reached + 1].off + this.chunks[this.reached + 1].size <= this.got) this.reached++;
    return this.reached;
  }

  private open() {
    const epoch = ++this.epoch;
    this.pending.clear();
    this.keyed = true;
    this.dec = new VideoDecoder({
      output: (f) => {
        if (epoch === this.epoch) { const n = Math.round((f.timestamp * FPS) / 1e6); this.pending.delete(n); this.store(f, n); }
        f.close();
      },
      error: (e) => { if (epoch === this.epoch) { console.warn("Decoder restarted.", e); this.dec = null; } },
    });
    this.dec.configure({ codec: this.codec, optimizeForLatency: true, colorSpace: { primaries: "bt709", transfer: "bt709", matrix: "bt709", fullRange: false } });
  }

  private store(f: VideoFrame, n: number) {
    const gl = this.gl;
    let slot = this.pool.find((s) => s.frame === n);
    if (!slot && this.pool.length < (this.film.pool ?? POOL)) {
      slot = { tex: gl.createTexture()!, frame: -1, fresh: true };
      gl.bindTexture(gl.TEXTURE_2D, slot.tex);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
      this.pool.push(slot);
    }
    // the frame furthest from where we are heading is the one to give up
    slot ??= this.pool.reduce((a, b) => (this.cost(b.frame) > this.cost(a.frame) ? b : a));
    gl.bindTexture(gl.TEXTURE_2D, slot.tex);
    if (slot.fresh) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f);
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, f);
    slot.fresh = false;
    slot.frame = n;
    this.ready = true;
  }

  private cost(frame: number) {
    let d = (frame - this.want) * this.dir;
    if (this.loop) { const n = this.chunks.length; d = ((d % n) + n) % n; if (d > n / 2) d -= n; }
    return d < 0 ? -d * 2 : d;
  }
  private has(n: number) { return this.pool.some((s) => s.frame === n); }

  /** Ask for a frame; keeps the decoder fed around it, in the direction we are moving. */
  seek(at: number, dir: number, loop = false) {
    const last = this.reach, n = this.chunks.length;
    if (!this.bytes || last < 0) return;
    this.want = Math.min(last, Math.max(0, at));
    if (dir) this.dir = dir;
    this.loop = loop && this.loaded === 1;
    if (!this.dec) this.open();
    const w = this.want;
    if (this.dir > 0) {
      const gap = this.loop ? ((((this.cursor - w) % n) + n + n / 2) % n) - n / 2 : this.cursor - w; // how far ahead we have fed
      if (this.keyed || gap < -GOP || gap > AHEAD + 1) {
        let all = true;
        for (let i = 0; i <= AHEAD && all; i++) { const f = this.loop ? (w + i) % n : Math.min(last, w + i); all = this.has(f) || this.pending.has(f); }
        if (all) return;
        if (!this.keyed && this.pending.size > GOP) { this.dec!.close(); this.open(); }
        this.cursor = Math.floor(w / GOP) * GOP;
      }
      for (;;) {
        const ahead = this.loop ? (((this.cursor - w) % n) + n) % n : this.cursor - w;
        if ((this.loop && ahead > n - GOP - 1 ? ahead - n : ahead) > AHEAD || this.dec!.decodeQueueSize > 5) break;
        if (this.cursor > last) { if (!this.loop) break; this.cursor = 0; }
        this.feed(this.cursor++);
      }
      return;
    }
    // going back: this group and the one before it, whole, one at a time
    for (let g = Math.floor(w / GOP); g >= 0 && g >= Math.floor(w / GOP) - 1; g--) {
      const from = g * GOP, to = Math.min(last + 1, from + GOP);
      let missing = false;
      for (let i = from; i < Math.min(to, w + 1); i++) if (!this.has(i) && !this.pending.has(i)) { missing = true; break; }
      if (!missing) continue;
      if (this.pending.size > GOP) break;
      for (let i = from; i < to; i++) this.feed(i);
      this.dec!.flush().catch(() => {}); // push the last frames of the group out
      this.keyed = true;
      break;
    }
  }

  private feed(i: number) {
    const c = this.chunks[i], key = i % GOP === 0;
    this.pending.add(i);
    this.keyed = false;
    this.dec!.decode(new EncodedVideoChunk({ type: key ? "key" : "delta", timestamp: Math.round((i * 1e6) / FPS), data: (c.of ?? this.bytes!).subarray(c.off, c.off + c.size) }));
  }

  /** The frame we asked for, or the nearest one at hand. */
  frame(): Slot | null {
    let best: Slot | null = null;
    for (const s of this.pool) if (s.frame >= 0 && (!best || Math.abs(s.frame - this.want) < Math.abs(best.frame - this.want))) best = s;
    return best;
  }
  /** Takes a frame out of the pool so it can be faded out in peace. The caller deletes its texture. */
  keep(s: Slot) { this.pool = this.pool.filter((q) => q !== s); return s.tex; }

  free() {
    this.epoch++;
    if (this.dec && this.dec.state !== "closed") this.dec.close();
    this.dec = null;
    for (const s of this.pool) this.gl.deleteTexture(s.tex);
    this.pool = [];
    this.pending.clear();
    this.ready = false;
  }
}
