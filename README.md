# Pebble

A cross-platform (**macOS, Windows, Linux**) floating companion bot for **Google Antigravity** featuring a zero-glow, real-time 3D matte-clay mascot.

## Current Prototype

This repository currently contains Pebble's **3D WebGL2 SDF sculpted matte-clay mascot** and interactive playground (zero external dependencies):

- `pebble-3d-preview.html` — Standalone live 3D playground (open directly in any modern browser).
- `src/Pebble3D.tsx` — Drop-in React/TypeScript WebGL2 component (`<Pebble3D />`) ready for the desktop app.

### Features Included
- **Zero-Glow Matte Clay Aesthetic:** Real-time WebGL2 raymarched SDF clay shader with subtle hand-sculpted dimples, pressed-in bead eye sockets, pastel clay blush, and soft ground contact shadows.
- **6 Matte Clay Colorways:** Warm Ivory, Matcha Sage, Dusty Terracotta, Cloud Slate, Lavender Mist, and Matte Charcoal.
- **States & Props:**
  - `idle` — Soft breathing; automatically takes a cozy coffee/tea break or naps after idling.
  - `thinking` — Contemplative tilt with `💭`.
  - `editing` (Working) — Sculpted clay hands typing away on a mini matte-charcoal laptop.
  - `approval` — Attentive stretch with `✋`.
  - `coffee` / `tea` — Stoneware mug with rising steam wisps and happy curved eyes.
  - `snack` — Interactive cookie treat with nom-nom mouth animation and bite progress.
  - `sleeping` — Plump dumpling nap pose, tucked paws, smooth curved lids, and floating `z Z Z`s.
- **Autonomous Emotes:** Periodically plays `float`, `jump`, `stretch`, `run`, and `morph` (clay cloud-bunny) during `idle`, `thinking`, `editing`, and `approval` — strictly paused while `sleeping`, `coffee`, `tea`, or `snack`.

## Quick Preview

Open `pebble-3d-preview.html` directly in your browser (Chrome, Arc, Safari, or Firefox).

## Roadmap

- [x] Real-time 3D matte-clay mascot & autonomous emotes
- [ ] Tauri v2 cross-platform always-on-top floating pill & card UI
- [ ] Google Antigravity Hooks (`~/.gemini/config/hooks.json`) & `agy acp` JSON-RPC bridge
