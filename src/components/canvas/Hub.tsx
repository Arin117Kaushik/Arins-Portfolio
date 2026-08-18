"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { audio } from "@/lib/audio";
import { pointerState, useUIStore, worldState } from "@/lib/store";
import { WORLDS, WorldMeta } from "@/lib/worlds";

// Holographic trading-card portals. Each card is a single GLSL shader:
// rounded-corner SDF, per-world procedural art, rainbow foil shimmer,
// diagonal sweep highlight, accent border glow. Text overlaid via canvas
// texture (transparent background — GLSL handles the dark panel).

const CARD_W = 2.7;
const CARD_H = 3.5;
const CORNER_R = 0.18;

// Text-only canvas — transparent bg, monospace text in the info panel.
// The shader composites this on top of the GLSL card body.
function textTexture(w: WorldMeta): THREE.CanvasTexture {
  const cw = 512;
  const ch = 660;
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const g = c.getContext("2d")!;
  // transparent background — GLSL draws the dark panel
  g.clearRect(0, 0, cw, ch);

  // divider line at the art/info boundary (58% from top)
  const panelY = Math.floor(ch * 0.58);
  g.strokeStyle = `${w.color}55`;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(24, panelY);
  g.lineTo(cw - 24, panelY);
  g.stroke();

  // world number — large, top-right of info panel
  g.textAlign = "right";
  g.fillStyle = `${w.color}99`;
  g.font = "700 80px monospace";
  g.fillText(w.index, cw - 28, panelY + 82);

  // world name — left-aligned, bold
  g.textAlign = "left";
  g.fillStyle = "#e8ecef";
  g.font = "700 44px monospace";
  g.fillText(w.name, 28, panelY + 74);

  // tag line
  g.fillStyle = "rgba(138,148,160,0.85)";
  g.font = "22px monospace";
  g.fillText(w.tag, 28, panelY + 108);

  // ENTER prompt — bottom right
  g.textAlign = "right";
  g.fillStyle = w.color;
  g.font = "600 24px monospace";
  g.fillText("ENTER →", cw - 28, ch - 32);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3  uColor;
  uniform vec2  uPointer;
  uniform float uHover;
  uniform float uFade;
  uniform float uWorld;      // 0=frontier 1=neon 2=depths 3=voxel
  uniform float uWorldIndex; // 0-3 for pulse phase stagger
  uniform sampler2D uTextTex;
  varying vec2 vUv;

  // --- Utility ---
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1,0)), u.x),
      mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x),
      u.y
    );
  }

  // --- Rounded-corner SDF ---
  float roundedBox(vec2 uv) {
    vec2 size = vec2(${CARD_W.toFixed(2)}, ${CARD_H.toFixed(2)});
    float r = ${CORNER_R.toFixed(2)};
    vec2 q = abs(uv - 0.5) * size - (size * 0.5 - r);
    return length(max(q, 0.0)) - r;
  }

  // --- Per-world art zone (vUv.y > 0.42, i.e. top 58%) ---
  vec3 artFrontier(vec2 uv) {
    // dusk sky gradient
    vec3 skyTop = vec3(0.12, 0.05, 0.06);
    vec3 skyHor = vec3(0.95, 0.50, 0.22);
    vec3 sky = mix(skyTop, skyHor, pow(uv.y, 0.55));
    // horizon noise for irregular mesa silhouette
    float horizon = 0.36 + noise(vec2(uv.x * 4.5, 0.0)) * 0.18;
    float mesa = smoothstep(horizon - 0.03, horizon + 0.01, uv.y);
    vec3 silhouette = vec3(0.082, 0.051, 0.035);
    vec3 col = mix(silhouette, sky, mesa);
    // low cloud wisps
    float cloud = noise(vec2(uv.x * 3.0 + uTime * 0.025, uv.y * 5.0)) * 0.14;
    col += cloud * vec3(0.4, 0.2, 0.1) * mesa;
    return col;
  }

  vec3 artNeon(vec2 uv) {
    vec3 bg = vec3(0.05, 0.02, 0.12);
    // circuit grid
    vec2 grid = fract(uv * vec2(7.0, 11.0));
    float hLine = smoothstep(0.90, 1.0, grid.y) + smoothstep(0.90, 1.0, 1.0 - grid.y);
    float vLine = smoothstep(0.90, 1.0, grid.x) + smoothstep(0.90, 1.0, 1.0 - grid.x);
    float lines = clamp(hLine + vLine, 0.0, 1.0);
    // diagonal slash accents
    float slash = smoothstep(0.93, 1.0, abs(fract((uv.x - uv.y) * 5.0) - 0.5) * 2.0);
    float glow = noise(uv * 2.0 + uTime * 0.04) * 0.18;
    vec3 col = bg + uColor * (lines * 0.75 + slash * 0.35 + glow);
    return col;
  }

  vec3 artDepths(vec2 uv) {
    vec3 bg = vec3(0.02, 0.05, 0.07);
    vec2 center = vec2(0.5, 0.5);
    float dist = length(uv - center);
    // concentric bioluminescent rings
    float rings = sin((dist - uTime * 0.06) * 28.0) * 0.5 + 0.5;
    float ringFade = smoothstep(0.55, 0.0, dist);
    float glow = noise(uv * 3.0 - uTime * 0.03) * 0.18;
    vec3 col = bg + uColor * rings * ringFade * 0.85 + uColor * glow;
    return col;
  }

  vec3 artVoxel(vec2 uv) {
    vec3 bg = vec3(0.04, 0.07, 0.03);
    // isometric grid via skewed UV
    vec2 isoUV = vec2(uv.x + uv.y * 0.5, uv.y);
    vec2 cell = fract(isoUV * 5.0);
    float edge = 1.0 - smoothstep(0.04, 0.12, min(cell.x, cell.y));
    edge += 1.0 - smoothstep(0.04, 0.12, min(1.0 - cell.x, 1.0 - cell.y));
    edge = clamp(edge, 0.0, 1.0);
    float depth = noise(floor(isoUV * 5.0) * 0.3) * 0.4;
    vec3 col = bg + uColor * (edge * 0.55 + depth * 0.25);
    return col;
  }

  void main() {
    // --- Rounded corners ---
    float sdf = roundedBox(vUv);
    if (sdf > 0.0) discard;
    float edgeAlpha = 1.0 - smoothstep(-0.02, 0.0, sdf);

    // --- Base card body ---
    vec3 col = mix(vec3(0.06, 0.07, 0.10), vec3(0.12, 0.14, 0.18), vUv.y);

    // --- Art zone (top 58%) ---
    float artMask = smoothstep(0.40, 0.44, vUv.y);
    // remap to 0-1 within art zone — clamped: negative y would feed
    // pow(x<0) in artFrontier → NaN, which mipmapBlur bloom smears
    // across the whole frame (black canvas)
    vec2 artUV = vec2(vUv.x, clamp((vUv.y - 0.42) / 0.58, 0.0, 1.0));

    vec3 art = vec3(0.0);
    if (uWorld < 0.5)       art = artFrontier(artUV);
    else if (uWorld < 1.5)  art = artNeon(artUV);
    else if (uWorld < 2.5)  art = artDepths(artUV);
    else                    art = artVoxel(artUV);

    col = mix(col, art, artMask);

    // --- Info panel dark overlay (bottom 42%) ---
    float infoMask = 1.0 - artMask;
    col = mix(col, vec3(0.028, 0.030, 0.038), infoMask * 0.65);

    // --- Pulse breath ---
    float pulse = 0.85 + 0.15 * sin(uTime * 4.2 + uWorldIndex * 1.3);

    // --- Holographic shimmer (mostly in the art zone — info panel stays dark) ---
    vec2 holoUV = vUv + uPointer * 0.12;
    float rainbow = holoUV.x * 3.0 + holoUV.y * 2.2 + uTime * 0.08;
    vec3 holo = 0.5 + 0.5 * cos(rainbow * 6.283 + vec3(0.0, 2.094, 4.189));
    float foilLines = sin((vUv.x - vUv.y) * 38.0) * 0.5 + 0.5;
    holo *= foilLines * 0.6 + 0.4;
    float holoStrength = (0.05 + uHover * 0.30) * (0.25 + 0.75 * artMask);
    col = col + holo * holoStrength;

    // --- Foil sweep highlight ---
    float sweepAngle = vUv.x * 0.7 + vUv.y * 0.3;
    float sweep = fract(sweepAngle + uTime * 0.12);
    float band = smoothstep(0.0, 0.04, sweep) * (1.0 - smoothstep(0.04, 0.12, sweep));
    col += band * 0.14 * (0.4 + uHover * 0.6) * holo;

    // --- World accent border glow ---
    float edgeD = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float border = 1.0 - smoothstep(0.0, 0.08, edgeD);
    col += uColor * border * (0.55 + uHover * 0.8) * pulse;

    // --- Text texture composite ---
    vec4 txt = texture2D(uTextTex, vUv);
    col = mix(col, txt.rgb, txt.a);

    // --- Final ---
    float alpha = edgeAlpha * uFade * (0.88 + uHover * 0.12);
    gl_FragColor = vec4(col, alpha);
  }
`;

function Portal({ w, i }: { w: WorldMeta; i: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const hot = useRef(false);
  const hover = useRef(0);

  const textTex = useMemo(() => textTexture(w), [w]);

  const uniforms = useMemo(
    () => ({
      uTime:       { value: 0 },
      uColor:      { value: new THREE.Vector3(...w.rgb) },
      uPointer:    { value: new THREE.Vector2(0, 0) },
      uHover:      { value: 0 },
      uFade:       { value: 1 },
      uWorld:      { value: ["frontier","neon","depths","voxel"].indexOf(w.id) },
      uWorldIndex: { value: i },
      uTextTex:    { value: textTex },
    }),
    [w, i, textTex]
  );

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const dt = Math.min(delta, 0.1);
    const t = state.clock.elapsedTime;
    hover.current += ((hot.current ? 1 : 0) - hover.current) * (1 - Math.exp(-10 * dt));

    g.position.x = w.x + pointerState.x * (0.22 + i * 0.04);
    g.position.y =
      Math.sin(t * 0.7 + i * 1.7) * 0.16 +
      pointerState.y * 0.15 +
      hover.current * 0.1;
    g.rotation.y = -w.x * 0.028 + pointerState.x * (0.05 + hover.current * 0.08);
    g.rotation.x = pointerState.y * (0.03 + hover.current * 0.06);
    g.scale.setScalar(1 + hover.current * 0.06);

    uniforms.uTime.value = t;
    uniforms.uPointer.value.set(pointerState.x, pointerState.y);
    uniforms.uHover.value = hover.current;
    uniforms.uFade.value = (0.88 + hover.current * 0.12) * (1 - worldState.t);
  });

  return (
    <group ref={groupRef} position={[w.x, 0, 0]}>
      <mesh
        onPointerOver={(e) => {
          e.stopPropagation();
          if (!hot.current) audio.blip();
          hot.current = true;
        }}
        onPointerOut={() => { hot.current = false; }}
        onClick={(e) => {
          e.stopPropagation();
          if (useUIStore.getState().world !== "hub") return;
          audio.tick();
          useUIStore.getState().setWorld(w.id);
        }}
      >
        <planeGeometry args={[CARD_W, CARD_H]} />
        <shaderMaterial
          vertexShader={VERT}
          fragmentShader={FRAG}
          uniforms={uniforms}
        />
      </mesh>
    </group>
  );
}

export default function Hub() {
  const booted = useUIStore((s) => s.booted);
  const world = useUIStore((s) => s.world);
  const group = useRef<THREE.Group>(null);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.visible = booted && (world === "hub" || worldState.t < 0.95);
  });

  return (
    <group ref={group} visible={false} position={[0, 0, 0]}>
      {booted && WORLDS.map((w, i) => <Portal key={w.id} w={w} i={i} />)}
    </group>
  );
}
