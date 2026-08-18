"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  EffectComposer,
  Bloom,
  ChromaticAberration,
  Vignette,
} from "@react-three/postprocessing";
import * as THREE from "three";
import { worldState } from "@/lib/store";

// _offset is the live Vector2 passed to ChromaticAberrationEffect as its
// offset uniform. The effect stores this instance by reference (via Uniform),
// so mutating it in useFrame drives the shader each frame with no React
// re-render and no ref to the effect object.
//
// Never pass ref={...} to a wrapEffect-wrapped component (<ChromaticAberration>
// etc.). wrapEffect uses JSON.stringify(props) as a useMemo dep, and a
// populated ref.current is a ChromaticAberrationEffect → Effect → Object3D
// with circular parent/children links → JSON.stringify throws.
const _BASE = new THREE.Vector2(0.0005, 0.00035); // constant — never written
const _DIVE = new THREE.Vector2(0.0045, 0.003);   // constant — never written
const _offset = new THREE.Vector2().copy(_BASE);   // mutable uniform carrier
const _lerp = new THREE.Vector2();

function AnimatedAberration() {
  const prevT = useRef(worldState.t);
  const burst = useRef(0);

  // worldState.t sits at 0 (hub) or 1 (inside a world) almost the whole
  // time — a permanent full-strength offset there reads as a busted CRT,
  // not HD. Drive the burst off t's rate of change instead: it spikes
  // during the ~1s dive and decays back to near-zero once t settles,
  // whichever end it lands on, so the aberration is a transition punch
  // rather than a filter over the whole visit.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = worldState.t;
    const rate = Math.abs(t - prevT.current) / Math.max(dt, 0.0001);
    prevT.current = t;
    const target = Math.min(1, rate * 0.6);
    burst.current += (target - burst.current) * (1 - Math.exp(-6 * dt));
    _lerp.lerpVectors(_BASE, _DIVE, burst.current);
    _offset.copy(_lerp);
  });

  return (
    <ChromaticAberration
      offset={_offset}
      radialModulation={false}
    />
  );
}

export default function Effects() {
  return (
    <EffectComposer>
      {/* mipmapBlur bleeds a soft blur across the WHOLE frame, not just
          bright pixels — that's what was hazing the hub cards' grid lines
          and text into a washed pastel blur. Threshold-gated bloom instead:
          only genuinely bright pixels (particles, neon edges) glow, and
          the rest of the frame — card art, text — stays sharp. */}
      <Bloom
        luminanceThreshold={0.8}
        luminanceSmoothing={0.2}
        intensity={0.5}
      />
      <AnimatedAberration />
      <Vignette
        eskil={false}
        offset={0.5}
        darkness={0.35}
      />
    </EffectComposer>
  );
}
