"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";

// Shared close-foreground detail layer: a handful of soft glow motes (or
// tiny cubes) drifting loosely around the camera — dust, spores, embers,
// pollen, whatever reads as "near atmosphere" per world. Same idiom as
// Wisp/Rain/mushrooms elsewhere: canvas dot texture + per-instance drift
// phase, following the camera so the field never runs out mid-journey.

function dotTexture(color: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

interface DriftProps {
  color: string;
  count?: number;
  size?: number;
  spread?: [number, number, number]; // half-extent box around the camera
  speed?: number;
  depthOffset?: number; // how far ahead of camera the field is centred
  shape?: "dot" | "cube";
}

export default function Drift({
  color,
  count = 22,
  size = 0.16,
  spread = [7, 3, 16],
  speed = 0.25,
  depthOffset = -9,
  shape = "dot",
}: DriftProps) {
  const tex = useMemo(() => dotTexture(color), [color]);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 2,
        y: Math.random(),
        z: Math.random(),
        phase: Math.random() * Math.PI * 2,
      })),
    [count]
  );
  const group = useRef<THREE.Group>(null);

  useFrame(({ camera, clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.children.forEach((child, i) => {
      const s = seeds[i];
      const drift = Math.sin(t * speed + s.phase);
      child.position.set(
        camera.position.x + s.x * spread[0] + drift * 0.4,
        s.y * spread[1] - spread[1] * 0.35,
        camera.position.z + depthOffset - s.z * spread[2]
      );
      if (shape === "cube") child.rotation.y = t * 0.3 + s.phase;
    });
  });

  return (
    <group ref={group}>
      {seeds.map((s, i) =>
        shape === "cube" ? (
          <mesh key={i} scale={size * (0.5 + s.y * 0.7)}>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color={color} transparent opacity={0.55} />
          </mesh>
        ) : (
          <Billboard key={i}>
            <mesh scale={size * (0.6 + s.y * 0.6)}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial
                map={tex}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          </Billboard>
        )
      )}
    </group>
  );
}
