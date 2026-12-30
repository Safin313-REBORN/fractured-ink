# FRACTURED INK — 3D Vertical Slice GDD & Portability Architecture

## Scope
Playable 3D vertical slice covering **Chapters 1 & 2 (The Neural Breach & Phase-Shift Mechanic)** built in React + TypeScript + Three.js (`@react-three/fiber` / `@react-three/drei`) + Zustand.

## Core Dual-Reality Contract
1. **0-Latency Swap (`Tab` or `Space + Shift`):**
   - Toggles `reality` between `SCIFI` (**Rayan // The Architect**) and `FANTASY` (**Maya // The Memory-AI**).
   - No reload, no animation lock, zero frame delay.
2. **Momentum Preservation:**
   - Velocity vector `(vx, vy, vz)` and active jump trajectory persist untouched across reality swaps.
   - Safe anti-clip nudge resolves overlap if swapping inside a newly materialized solid volume.
3. **Dual Collision Layers:**
   - `shared`: Always tangible in both realms (starting vaults, hub decks, exit rift portals).
   - `scifi-only`: Tangible only in `SCIFI` (neon laser bridges, Aether server barriers, red laser gates, amber hack terminals, magnetic grapple beacons). Rendered as translucent cyan blueprint wireframes in `FANTASY`.
   - `fantasy-only`: Tangible only in `FANTASY` (mossy floating ruins, bioluminescent roots, spirit vine buds, purple corrupted brambles/bridges purifiable by **Ink Bloom**). Rendered as translucent emerald-gold ink wireframes in `SCIFI`.
4. **Shader & Lighting Transition:**
   - Expanding custom GLSL shockwave dome centered on the player: cyan scanline glitch wave for `SCIFI`, emerald-gold watercolor ink ripple for `FANTASY`.
   - Dynamic scene fog, ambient hemisphere, directional rim light, and emissive sky architecture switch synchronously.

## Engine Portability Blueprint (UE5 / Godot 4)
| Web Module | UE5 Equivalent | Godot 4 Equivalent |
| :--- | :--- | :--- |
| `src/core/PhaseShiftManager.ts` | `UPhaseShiftSubsystem` (GameInstanceSubsystem) | `PhaseShiftManager.gd` (Autoload Singleton) |
| `src/core/PhysicsState.ts` | Custom `UCharacterMovementComponent` + Collision Channels (`ECC_SciFi`, `ECC_Fantasy`) | `CharacterBody3D` + Physics Layers 2 (`SciFi`) & 3 (`Fantasy`) |
| `src/worlds/DualLayerSync.tsx` | Level Streaming Instances + Material Parameter Collection (`MPC_PhaseState`) | Dual `Node3D` Sub-Trees + Global Shader Uniform (`phase_blend`) |
| `src/characters/RayanController.tsx` | `BP_Rayan` Pawn + AnimBP | `Rayan.tscn` + `AnimationTree` |
| `src/characters/MayaController.tsx` | `BP_Maya` Pawn + Spirit Morph Montage | `Maya.tscn` + Wolf/Hawk Morph StateMachine |
