# Stackfort — Sprite-Stacked Maze Tower Defense

A fake-3D **Maze Tower Defense** game built with **TypeScript**, **HTML5 Canvas 2D**, **Vite**, and a procedural **sprite-stacking** engine (zero external image or audio assets).

## Features
- **Procedural Sprite-Stacking (`src/rendering/spriteStack.ts`)**: Pre-bakes layered 2D slices onto offscreen `<canvas>` buffers with vertical depth shading, dynamic Y-sorting (painter's algorithm), rotating turrets, ground contact shadows, hit flashes, and frost tints.
- **Dynamic Maze Pathfinding (`src/world/pathfinding.ts`)**: Real-time A* routing and BFS distance fields recalculate instantly as towers are placed or sold.
- **Anti-Block Validation & Live Preview**: Strictly blocks sealing off either the spawn portal or any active enemy's path to the castle, displaying a red invalid highlight and live recalculated dotted route preview before placement.
- **3 Upgradable Towers (`src/entities/towers.ts`)**: Archer (rapid single-target), Mortar (arcing AoE artillery), and Frost (slowing crystal obelisk), each with 3 visual upgrade tiers, targeting priorities (`First`, `Closest`, `Strongest`), and partial gold sell refunds.
- **10 Escalating Waves (`src/world/waves.ts`)**: Swarmers, Raiders, Armored Iron Tanks, and Dreadnought Bosses, with early-send gold bonuses, auto-wave toggle, and `1x` / `2x` speed.
- **Procedural Web Audio (`src/core/audio.ts`)**: Synthesized sound effects for building, firing, explosions, frost hits, upgrades, wave horns, and victory/defeat stings.

## Controls
- **`1` / `2` / `3`**: Select Archer / Mortar / Frost tower
- **Left Click**: Place selected tower or click an existing tower to inspect
- **Right Click / `Esc`**: Cancel selection (or toggle Pause when nothing is selected)
- **`Space`**: Send next wave
- **`F`**: Toggle `1x` / `2x` speed
- **`U` / `X`**: Upgrade / Sell selected tower
- **`P` / `M` / `R`**: Pause / Mute / Restart

## Running Locally
```bash
npm install
npm run dev
```

## Running Tests & Production Build
```bash
npx --yes tsx --test src/logic.test.ts
npm run build
```
