# 3D Neural Network Graph Viewer (Three.js + WASM)

Target Phase 3 interactive visualizer capable of rendering **100,000+ nodes** smoothly on mobile and desktop screens.

## Architecture
- **Main UI Thread:** Three.js WebGL renderer (`InstancedMesh` / custom `ShaderMaterial` point clouds & animated edge waves).
- **Web Worker:** Loads `services/wasm-layout` (`neuro-wasm-layout`) compiled via `wasm-pack` for off-thread Barnes-Hut 3D Force-Directed layout computation.
- **LOD System (from Spec Section IV):**
  - `Camera Z > 2000` (**Macro View**): Glowing clan cluster nebula / major banner groupings.
  - `500 < Camera Z <= 2000` (**Meso View**): Clan-colored glowing nodes with pulsing electric-wave connection threads.
  - `Camera Z <= 500` (**Micro View**): Dynamic 3D profile cards showing portrait (AVIF), name, dates, and gold verification badge.
