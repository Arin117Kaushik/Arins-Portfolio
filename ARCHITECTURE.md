# Arin's Portfolio — Technical Overview

This doc walks through the stack, structure, and reasoning behind the site for anyone reviewing the code. It's written for a fellow developer, not a recruiter.

## What this is

Not a standard portfolio layout (hero, projects grid, contact form). It's a "save file" narrative experience, structured like a video game:

```
Boot (splash / press start)
  → Hub (level-select: 4 holographic world cards)
    → Frontier / Neon City / Hollow Depths / Voxel Plains
      (each a scroll-driven 3D journey with its own visual language)
    → The Camp (campfire scene, contact terminal, full project index)
```

There is exactly one route (`/`). Everything above is UI state, not navigation — no client-side routing, no multi-page structure. A single `<Canvas>` stays mounted the whole time; "pages" are really just which 3D scene is active and where the camera sits.

## Stack

| Layer | Tech | Version |
|---|---|---|
| Framework | Next.js (App Router) | 16.2 |
| UI | React | 19.2 |
| Language | TypeScript | 5 |
| 3D renderer | Three.js + React Three Fiber | three 0.185, fiber 9.6 |
| 3D helpers | @react-three/drei | 10.7 |
| Postprocessing | @react-three/postprocessing | 3.0 |
| DOM animation | Framer Motion | 12.4 |
| DOM animation | GSAP | 3.15 |
| Global state | Zustand | 5.0 |
| Styling | Tailwind CSS | v4 |
| Audio | Web Audio API (native, no library) | — |

Notably absent: no CMS, no database, no backend, no image assets, no audio files. Every visual and every sound is generated in code at runtime — more on why below.

## Two-layer architecture

Everything on screen comes from one of two layers, and the split is deliberate:

**`src/components/canvas/`** — the React Three Fiber scene graph, rendered inside a single fixed-position `<Canvas>`. This is the 3D world: camera, particles, terrain, lighting, postprocessing.

**`src/components/dom/`** — plain HTML/CSS overlaid on top (`z-index` layered above the canvas). This is all text, buttons, the terminal, the cursor. Nothing here is a Three.js object.

The two layers don't talk to each other through props or React context. They talk through two small files in `src/lib/`:

- **`store.ts`** — a Zustand store (`useUIStore`) for the handful of things that actually need a React re-render (which world is active, sound on/off, boot state), plus several **plain mutable objects** (`scrollState`, `pointerState`, `worldState`, `focusState`) that are *not* React state.

The mutable-object pattern is the one architectural decision worth calling out. Scroll position, pointer position, and camera-dive progress change every single frame. Routing that through `useState` would mean a full React re-render 60 times a second. Instead, a DOM component's `useEffect` runs its own `requestAnimationFrame` loop and writes straight into the mutable object; a canvas component's `useFrame` (R3F's own per-frame hook) reads the same object and pushes values into a shader uniform or mesh transform directly. No re-render, no prop drilling, both layers just read/write the same plain object each frame.

- **`content.ts`** — every piece of site copy in one place (bio, project descriptions, skills). No copy is hardcoded in a component.
- **`worlds.ts`** — the 4 worlds' ids, palettes, and hub layout positions. Single source of truth both the 3D hub cards and the DOM captions read from.
- **`audio.ts`** — the sound engine (see below).
- **`canvasArt.ts`** — two small shared helpers (`glowTexture`, `makeFlat`) for the repeated "draw a radial gradient onto a canvas and use it as a texture" pattern, factored out so each world file isn't hand-rolling the same 10 lines.

## Canvas layer, component by component

| File | What it does |
|---|---|
| `Experience.tsx` | Owns the `<Canvas>`. Contains the camera rig (`Rig`): a hand-tuned Catmull-Rom curve the camera flies along as you scroll, with mouse parallax, look-ahead steering, and a banking roll into turns. Also handles the "dive" — a 10-unit camera push through the hub portal when you enter a world. |
| `Particles.tsx` | The centerpiece. One GPU shader drives 30,000 (10,000 on mobile) points that carry the site's whole visual narrative: particles far from camera are chaotic noise, particles deep in the corridor snap into laminar flow, and a flagged subset assembles into a text-shaped "constellation" at the very end. Also handles pointer-repulsion (the swarm parts around your cursor, even through DOM content) and a hover→particle-color link (see `focusState` below). |
| `Hub.tsx` | The 4 level-select cards. Each is a single custom GLSL shader — not a textured plane — handling rounded corners (signed distance field), per-world procedural art, holographic rainbow shimmer, and a composited text-canvas overlay, all in one fragment shader. |
| `HubAmbient.tsx` / `WorldAmbient.tsx` | Animated noise-based color-wash planes that sit behind the hub/each world, giving the particle field a sense of depth without any image assets. (These two are ~80% duplicate code — a known cleanup candidate, not yet merged because they follow the camera differently.) |
| `Frontier.tsx`, `NeonCity.tsx`, `Depths.tsx`, `Voxel.tsx` | The four worlds. Each builds its own scene from `<canvas>`-drawn silhouette textures (mesas, towers, stalactites) or, for Voxel, one `InstancedMesh` of thousands of colored cubes that animate into place as you scroll. |
| `Camp.tsx` | The campfire exit scene — flipbook flame animation, rising embers, night sky with the 4 worlds visible as distant lights. |
| `Drift.tsx` | A shared "foreground detail" component reused across all 4 worlds — dust, spores, glitch-sparks, or floating blocks drifting near the camera, parameterized per world (color, count, shape). |
| `Effects.tsx` | The postprocessing stack: Bloom, chromatic aberration, vignette. Worth reading the comments here — this file went through two real bugs (see "Things that were actually wrong" below). |

## DOM layer, component by component

| File | What it does |
|---|---|
| `Boot.tsx` | The splash screen. Letter-by-letter title animation, a fake boot log, and "PRESS START" — which doubles as the required user gesture to unlock the AudioContext (browsers block audio until a real click). |
| `Worlds.tsx` | The biggest file (~500 lines) — intentionally, since it's the seam between "hub," "in a world," and "camp" UI states. Contains the hub whisper text, each world's scroll-driven story captions, the world-clear screens, and the entire Camp UI (terminal, identity card, contact links, project index modal). |
| `HUD.tsx` | Fixed chrome that's always visible: name/tagline top-left, current-world label top-right, sound toggle, scroll-progress bar. |
| `Cursor.tsx` | Custom cursor — a dot plus 4 independently-damped corner brackets that snap to whatever's being hovered, GSAP-eased. Disabled entirely on touch devices. |
| `DecryptText.tsx` | Terminal-style "decrypt" text reveal (scrambled characters settle into place) for headings, triggered once on scroll-into-view. |
| `TiltCard.tsx` | Pointer-tilt "holographic trading card" effect (3D rotation + rainbow foil sheen via CSS custom properties), used for the identity card in Camp. |
| `WorkflowDiagram.tsx` | Small animated pictograms (e.g. "CAPTCHA solved → portal parsed → sheet updated") used in the project index in place of real screenshots — the underlying work projects can't legally show real UI, so this shows the *mechanism* instead. |
| `Terminal.tsx` | A working fake shell (`help`, `sudo hire-me`, `ls artifacts`, etc.) as the contact CTA. |
| `SoundDirector.tsx` | Renders nothing — just watches scroll position and world state, and cues audio (chimes at story beats, a "thump" on world transitions, ambient drips/crackles) accordingly. |

## The audio system

No `.mp3`/`.wav` files anywhere. `audio.ts` is a ~300-line synthesizer built directly on the Web Audio API: two detuned oscillators through a lowpass filter for an ambient drone (a different "patch" per world), filtered noise for scroll-velocity-driven wind, and one-shot oscillator envelopes for chimes/thumps/blips. Everything routes through one master gain node, so mute is a single line of code.

## Why zero art/audio assets

This wasn't an early-stage placeholder decision that never got revisited — it's the load-bearing identity of the project. The footer copy says it outright: *"three.js, react three fiber, gsap, and an unreasonable amount of particles."* Every visual is either a hand-rolled GLSL shader or a JS `<canvas>` drawing turned into a texture; every sound is synthesized. It keeps the repo dependency-light and the bundle small, and it's a genuine technical flex for a data/automation/AI portfolio — the site *is* a demonstration of building pipelines from primitives, which is also literally the subject matter of the projects it's showcasing.

## Things that were actually wrong (and how they got found)

Worth including because this is the kind of thing worth a second pair of eyes on:

1. **Chromatic aberration was permanently on.** The postprocessing chromatic-aberration effect was driven by `worldState.t`, a value that goes from 0 (hub) to 1 (inside any world) and then *stays* at 1 for the whole time you're browsing a world — not just during the transition. So the "dive" visual punch was actually a permanent full-screen RGB-channel split applied to all 30,000 particles for the entire visit. Fixed by driving the aberration off the *rate of change* of `worldState.t` instead of its absolute value, so it spikes during the ~1s transition and decays back down once the camera settles.
2. **Bloom was hazing the whole frame.** `@react-three/postprocessing`'s `Bloom` effect has a `mipmapBlur` mode that blurs the entire rendered frame through a mipmap chain and adds it back everywhere — not just on bright pixels, regardless of the `luminanceThreshold` prop. On a scene with fine detail (card grid lines, small text baked into shader-composited textures), this read as a soft, washed-out, low-contrast haze rather than a crisp highlight glow. Switched to standard threshold-gated bloom (`mipmapBlur` off), which only blooms pixels above a set brightness and leaves everything else untouched.

Both were the actual root cause of "this looks like an old CRT TV, not HD" — worth checking if you run into a similarly hazy/desaturated read on a Three.js scene with postprocessing.

## Things I'd want a second opinion on

- **`HubAmbient.tsx` / `WorldAmbient.tsx` duplication** — flagged above, not yet merged.
- **Mobile performance** — quality auto-downgrades (30k → 10k particles) based on a `navigator.userAgent` sniff + viewport width check in `Experience.tsx`. No real device testing beyond that; genuinely unsure how this performs on a mid-range Android phone.
- **Accessibility of a heavily-animated, scroll-hijacking experience** — `prefers-reduced-motion` is respected for the DOM-side animations (decrypt text, tilt card, grain, cursor blink) but the 3D camera rig and particle field itself don't currently have a reduced-motion fallback. Is that an acceptable trade-off for a portfolio piece, or worth a "skip the ride" static mode?
- **The two-layer mutable-state pattern** — is this actually the right call for a site this size, or over-engineered for what's fundamentally a portfolio page? It exists because per-frame values (scroll, pointer, camera dive) genuinely can't go through React state without a real perf cost, but I'd be curious whether there's a cleaner way to express the DOM↔canvas handoff.

## Running it locally

```bash
npm install
npm run dev
```

Opens on `http://localhost:3000`. No environment variables, no external services — it's a fully static, self-contained Next.js app.

## Repo structure

```
src/
  app/                 Next.js App Router — layout, the one page, global CSS
  components/
    canvas/            React Three Fiber — the 3D scene
    dom/               Plain HTML/CSS overlay — UI, text, terminal
  lib/
    store.ts           Zustand store + the mutable cross-layer state objects
    content.ts          All site copy
    worlds.ts           World metadata (ids, palettes, positions)
    audio.ts             Web Audio synthesis engine
    canvasArt.ts         Shared canvas-texture helpers
```
