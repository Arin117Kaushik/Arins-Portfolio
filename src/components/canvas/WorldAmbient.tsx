"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pointerState, useUIStore, worldState } from "@/lib/store";
import type { WorldId } from "@/lib/worlds";

// Per-world GLSL atmosphere plane — same pattern as HubAmbient, fades IN
// on dive instead of out. Follows the camera so the glow fills the
// background throughout the full corridor journey.
// AdditiveBlending: only adds light, never occludes world geometry.

const vert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const frag = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  uniform vec2  uPointer;
  uniform vec3  uColor;
  varying vec2  vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i),                    hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)),   hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 uv = vUv - 0.5;
    uv += uPointer * 0.03;

    // three octaves, 1.5x faster than HubAmbient for kinetic world feel
    float n  = noise(uv * 2.8 + uTime * 0.09);
    n       += noise(uv * 6.0 - uTime * 0.06) * 0.5;
    n       += noise(uv * 12.0 + uTime * 0.038) * 0.25;
    n /= 1.75;

    // world accent at centre, near-black at edges
    vec3 cool = vec3(0.03, 0.03, 0.06);
    vec3 col  = mix(cool, uColor, n * 0.55 + 0.25);

    // radial vignette — brighter toward centre
    float r    = length(uv) * 1.6;
    float edge = clamp(1.0 - r, 0.0, 1.0);
    float alpha = n * 0.35 * edge * uFade;

    gl_FragColor = vec4(col, alpha);
  }
`;

interface WorldAmbientProps {
  r: number;
  g: number;
  b: number;
  worldId: WorldId;
}

export default function WorldAmbient({ r, g, b, worldId }: WorldAmbientProps) {
  const mesh = useRef<THREE.Mesh>(null);

  const uniforms = useMemo(
    () => ({
      uTime:    { value: 0 },
      uFade:    { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uColor:   { value: new THREE.Vector3(r, g, b) },
    }),
    // color is static per instance — intentional
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useFrame((state, delta) => {
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(delta, 0.1);
    const world = useUIStore.getState().world;
    const active = world === worldId;
    const fade = active ? worldState.t : 0;
    m.visible = fade > 0.02;
    if (!m.visible) return;
    // follow camera so ambient fills the background throughout the journey
    m.position.set(state.camera.position.x, 0, state.camera.position.z - 20);
    uniforms.uTime.value += dt;
    uniforms.uFade.value += (fade - uniforms.uFade.value) * (1 - Math.exp(-3 * dt));
    uniforms.uPointer.value.set(pointerState.x, pointerState.y);
  });

  return (
    <mesh ref={mesh} visible={false}>
      {/* 60×36 fills the viewport at the 20-unit tracking distance (FOV 60°) */}
      <planeGeometry args={[60, 36]} />
      <shaderMaterial
        vertexShader={vert}
        fragmentShader={frag}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}
