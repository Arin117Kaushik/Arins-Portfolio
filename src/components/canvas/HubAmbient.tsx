"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pointerState, useUIStore, worldState } from "@/lib/store";

// Animated GLSL noise backdrop for the hub — gives the particle field
// a sense of depth and cosmic color temperature without any AI assets.
// AdditiveBlending: it only adds light, never occludes anything.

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
  varying vec2  vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i),           hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 uv = vUv - 0.5;
    // pointer parallax — very subtle depth cue
    uv += uPointer * 0.03;

    // layered noise — three octaves, slow drift
    float n  = noise(uv * 2.8 + uTime * 0.06);
    n       += noise(uv * 6.0 - uTime * 0.04) * 0.5;
    n       += noise(uv * 12.0 + uTime * 0.025) * 0.25;
    n /= 1.75;

    // cool-to-warm nebula: deep blue-violet at edges, ember at center
    vec3 cool = vec3(0.06, 0.05, 0.18);  // deep violet
    vec3 warm = vec3(0.12, 0.04, 0.02);  // ember embers
    vec3 col  = mix(cool, warm, n * 0.5 + 0.25);

    // radial vignette — brighter toward centre
    float r    = length(uv) * 1.6;
    float edge = clamp(1.0 - r, 0.0, 1.0);
    float alpha = n * 0.22 * edge * uFade;

    gl_FragColor = vec4(col, alpha);
  }
`;

export default function HubAmbient() {
  const mesh = useRef<THREE.Mesh>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFade: { value: 1 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    }),
    []
  );

  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(delta, 0.1);
    const world = useUIStore.getState().world;
    m.visible = world === "hub" || worldState.t < 0.85;
    if (!m.visible) return;
    const fade = 1 - worldState.t;
    uniforms.uTime.value += dt;
    uniforms.uFade.value += (fade - uniforms.uFade.value) * (1 - Math.exp(-3 * dt));
    uniforms.uPointer.value.set(pointerState.x, pointerState.y);
  });

  return (
    <mesh ref={mesh} position={[0, 0, -2]} visible={false}>
      {/* large enough to fill the viewport at any reasonable aspect ratio */}
      <planeGeometry args={[40, 24]} />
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
