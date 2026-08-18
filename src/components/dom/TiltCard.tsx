"use client";

import { useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from "react";

// Holographic pointer-tilt card: exponentially smoothed rotation + a
// pointer-tracked foil-shine layer, driven entirely by CSS custom
// properties consumed in globals.css (.tilt-card::before/::after).

interface TiltState {
  rx: number;
  ry: number;
  gx: number;
  gy: number;
  angle: number;
}

const REST: TiltState = { rx: 0, ry: 0, gx: 50, gy: 50, angle: 0 };

export default function TiltCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const target = useRef<TiltState>({ ...REST });
  const current = useRef<TiltState>({ ...REST });

  useEffect(() => {
    let raf: number;
    let last = performance.now();
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const k = 1 - Math.exp(-14 * dt);
      const c = current.current;
      const t = target.current;
      c.rx += (t.rx - c.rx) * k;
      c.ry += (t.ry - c.ry) * k;
      c.gx += (t.gx - c.gx) * k;
      c.gy += (t.gy - c.gy) * k;
      c.angle += (t.angle - c.angle) * k;
      const el = ref.current;
      if (el) {
        el.style.setProperty("--rx", `${c.rx.toFixed(2)}deg`);
        el.style.setProperty("--ry", `${c.ry.toFixed(2)}deg`);
        el.style.setProperty("--gx", `${c.gx.toFixed(1)}%`);
        el.style.setProperty("--gy", `${c.gy.toFixed(1)}%`);
        el.style.setProperty("--holo-angle", `${c.angle.toFixed(1)}deg`);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    target.current = {
      rx: (0.5 - py) * 10,
      ry: (px - 0.5) * 12,
      gx: px * 100,
      gy: py * 100,
      angle: Math.atan2(py - 0.5, px - 0.5) * (180 / Math.PI),
    };
  }, []);

  const onLeave = useCallback(() => {
    target.current = { ...REST, angle: target.current.angle };
  }, []);

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`tilt-card ${className ?? ""}`}
      style={{
        transform:
          "perspective(700px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))",
      }}
    >
      {children}
    </div>
  );
}
