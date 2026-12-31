# FRACTURED INK (3D)

Playable 3D dual-reality action-adventure vertical slice covering **Chapters 1 & 2 (The Neural Breach & Phase-Shift Mechanic)** — built with **React Three Fiber**, **Three.js**, **TypeScript**, and **Zustand**.

- **Live Demo:** https://fractured-ink-3d.vercel.app
- **Design Doc:** [docs/GDD_FracturedInk_3D.md](docs/GDD_FracturedInk_3D.md)

## Core Dual-Reality Mechanics
- **0-Latency Reality Swap (`Tab` or `Space + Shift`):** Instantly toggles between **SCIFI** (*Rayan // The Architect*) and **FANTASY** (*Maya // The Memory-AI*) with no reload or animation lock.
- **Momentum Preservation:** Velocity vectors `(vx, vy, vz)` and active jump trajectories persist seamlessly across swaps, with anti-clip safety resolution.
- **Dual Collision Layers:** `shared` surfaces remain solid in both realities; `scifi-only` (laser bridges, Aether barriers, hack terminals, grapple beacons) and `fantasy-only` (mossy floating ruins, bioluminescent roots, corrupted brambles) appear as translucent wireframes in the opposite realm.
- **GLSL Phase-Shift VFX:** Expanding custom shockwave dome centered on the player (cyan scanline glitch wave for `SCIFI`, emerald-gold watercolor ink ripple for `FANTASY`) with synchronized lighting and fog shifts.

## Tech Stack
- **3D & Rendering:** Three.js `0.169`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`
- **Frontend & State:** React 18, TypeScript, Zustand 5, Lucide Icons, Vite 5

## Getting Started
```bash
npm install
npm run dev       # http://localhost:5174
npm run build     # Type-check + production bundle
npm run preview
```
