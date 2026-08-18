"use client";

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
const _BASE = new THREE.Vector2(0.0008, 0.0006);  // constant — never written
const _DIVE = new THREE.Vector2(0.006, 0.004);    // constant — never written
const _offset = new THREE.Vector2().copy(_BASE);   // mutable uniform carrier
const _lerp = new THREE.Vector2();

function AnimatedAberration() {
  useFrame(() => {
    const t = worldState.t;
    _lerp.lerpVectors(_BASE, _DIVE, t * t);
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
      <Bloom
        luminanceThreshold={0.85}
        luminanceSmoothing={0.08}
        intensity={0.6}
        mipmapBlur
      />
      <AnimatedAberration />
      <Vignette
        eskil={false}
        offset={0.5}
        darkness={0.55}
      />
    </EffectComposer>
  );
}
