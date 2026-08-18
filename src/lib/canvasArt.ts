import * as THREE from "three";

// Shared canvas-texture drawing primitives — the "radial glow" and
// "silhouette flat" idioms were hand-copied into several world files.
// One home for each so world files only carry the art unique to them.

/** Soft radial-gradient glow, centred, square canvas. */
export function glowTexture(
  size: number,
  stops: [number, string][],
  innerRadius = 0,
  radius = size / 2
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const cx = size / 2;
  const glow = g.createRadialGradient(cx, cx, innerRadius, cx, cx, radius);
  stops.forEach(([offset, color]) => glow.addColorStop(offset, color));
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/** Silhouette flat: a filled/stroked canvas drawing in a single ink color. */
export function makeFlat(
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  ink: string,
  w = 512,
  h = 256
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = ink;
  g.strokeStyle = ink;
  draw(g, w, h);
  return new THREE.CanvasTexture(c);
}
