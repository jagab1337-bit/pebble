# Pebble

A cross-platform (**macOS, Windows, Linux**) floating companion bot for **Google Antigravity** featuring a real-time 3D **translucent glowing gemstone** mascot.

## Current Prototype

This repository currently contains Pebble's **3D WebGL2 SDF translucent gemstone mascot** and interactive playground (zero external dependencies):

- `pebble-3d-preview.html` — Standalone live 3D playground (open directly in any modern browser).
- `src/Pebble3D.tsx` — Drop-in React/TypeScript WebGL2 component (`<Pebble3D />`) ready for the desktop app.

### Features Included
- **Translucent Glowing Gemstone Shader:** Real-time WebGL2 raymarched SDF crystal shader with Beer-Lambert transmission, internal refracted quartz veins, inner subsurface luminescence, glossy studio softbox highlights, Fresnel rim sheen, colored ground caustics, and procedural iridescent fire for Black Opal.
- **6 Precious Gemstone Colorways:** Moonstone, Emerald Jade, Rose Quartz, Aquamarine, Amethyst, and Black Opal.
- **States & Props:**
  - `idle` — Soft breathing; automatically takes a cozy coffee/tea break or naps after idling.
  - `thinking` — Contemplative tilt with `💭`.
  - `editing` (Working) — Sculpted crystal hands typing away on a mini matte-charcoal laptop.
  - `approval` — Attentive stretch with `✋`.
  - `coffee` / `tea` — Stoneware mug with rising steam wisps and happy curved eyes.
  - `snack` — Interactive cookie treat with nom-nom mouth animation and bite progress.
  - `sleeping` — Plump dumpling nap pose, tucked paws, smooth curved lids, and floating `z Z Z`s.
- **Autonomous Emotes:** Periodically plays `float`, `jump`, `stretch`, `run`, and `morph` (crystal cloud-bunny) during `idle`, `thinking`, `editing`, and `approval` — strictly paused while `sleeping`, `coffee`, `tea`, or `snack`.

## Quick Preview

Open `pebble-3d-preview.html` directly in your browser (Chrome, Arc, Safari, or Firefox).

## Roadmap

- [x] Real-time 3D glowing gemstone mascot & autonomous emotes
- [ ] Tauri v2 cross-platform always-on-top floating pill & card UI
- [ ] Google Antigravity Hooks (`~/.gemini/config/hooks.json`) & `agy acp` JSON-RPC bridge
