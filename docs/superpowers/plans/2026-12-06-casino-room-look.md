# Casino room look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the 3D casino room the materials of a real casino hall: a patterned carpet, a walnut wainscot under a fabric wall, a coffered ceiling, brass sconces, and dressed game tables under warm pools of light. All of it is drawn in code.

**Architecture:**
- New canvas textures go in `textures.ts`, and a new `casino-materials.ts` builds the shared materials once.
- `casinoShell` and `casino-decor.ts` dress the floor, walls and ceiling.
- Pure placement rules (sconces, light pools) live in `_lib/casino-layout.ts` and are unit-tested.
- The dice table is re-dressed with the shared materials.
- The later table PRs (roulette, jackpot, poker, Roue) reuse `casino-materials.ts`.

**Tech Stack:** three.js (lazy, under `src/app/immersion/`), canvas 2D textures, Vitest (node).

**Spec:** `docs/superpowers/specs/2026-12-06-casino-tables-design.md` §9.2. It also keeps `docs/superpowers/specs/2026-12-04-casino-upgrade-design.md` §6: the 70 / 30 sci-fi / Tunisian balance.

## Global Constraints

- No new dependency, and no downloaded asset: every texture is drawn on a canvas in code. Three.js is used only under `src/app/immersion/`, and `_lib/` never imports it.
- Textures are 512–1024 px, built once per room build and shared. Nothing is allocated per frame.
- `highQuality` off: the new textures still show, but no new lights are added (the light pools become emissive discs).
- The room's layout does not move. `casino-layout.test.ts` keeps passing: the aisle stays free and the stations stay where they are.
- Respect `prefers-reduced-motion` (no new motion is planned beyond static light). The room works at 360 px.
- Errors go through `clientLogger` / `logger`. Code, comments and commits are in English; any visible text is in French with NBSP before ; : ! ?. Files use LF.
- Commits are labelled `casino` and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Local servers run with `DATABASE_URL=postgres://none:none@127.0.0.1:1/none`. Headless Edge uses CDP port 9555, never 9333 or 9444. Never run `npm run escape:solutions`.

## Review Focus

- Frame time: the room must not get noticeably slower. Compare `__musee3d` frame timing, or the renderer's `info.render.calls`, before and after, at the same spot.
- Tiling: the carpet and damask must not stretch differently on walls of different lengths. Use repeat per wall or separate meshes, not one stretched box UV.
- Z-fighting: new wall or floor layers against the existing zellige band, runner, stage ring, door and sign. Offset every layer by a few millimetres and keep a consistent order.
- Contrast: the screens, the sign and Nova's bubble must stay readable against the new, warmer walls.
- Low quality (`highQuality` false): there must be no new real-time lights, and the textures must still be present.

---

### Task 1: Placement rules and the shared materials

**Files:**
- Modify: `src/app/immersion/_lib/casino-layout.ts` (add `sconces` and `tablePools` to `CasinoLayout`)
- Test: `src/app/immersion/_lib/casino-layout.test.ts`
- Modify: `src/app/immersion/_three/textures.ts` (new texture makers)
- Create: `src/app/immersion/_three/casino-materials.ts`

**Interfaces:**
- Produces:
  - `CasinoLayout.sconces: { x: number; z: number; turn: number }[]`. These are brass sconces on the two long walls, one between each pair of neighbouring columns, at 0.1 m from the wall. `turn` faces the room.
  - `CasinoLayout.tablePools: { id: "des" | "poker" | "roulette" | "jackpot" | "roue"; x: number; z: number; r: number }[]`. Each is a warm pool of light centred on that station's playing surface, with a radius covering the table plus 0.4 m.
  - `casinoMaterials(highQuality: boolean)` returns `{ carpet, fabric, walnut, baize, brass, leather, wainscot }: Record<…, THREE.MeshStandardMaterial>`. The result is cached per `highQuality`, so a second call returns the same objects.
  - New texture makers in `textures.ts`, each returning a `THREE.CanvasTexture` with `RepeatWrapping`:
    - `casinoCarpetTexture()`: deep navy `#0d1530`, with a lattice of eight-pointed stars in muted gold `#b8933a` and teal `#1f6f78`, 1024 px.
    - `damaskTexture()`: deep plum `#2a1233`, with a faint star damask a few shades lighter, 512 px.
    - `walnutTexture()`: walnut grain, 1024 × 256 px.
    - `baizeTexture()`: green baize `#0f5a43` with a fine nap noise, 512 px.
    - `leatherTexture()`: padded oxblood `#4a1414` with soft stitch lines, 512 px.

- [ ] **Step 1: Failing tests for the placement rules** (in `casino-layout.test.ts`)

```ts
it("hangs a sconce between each pair of columns on both long walls, against the wall", () => {
  const L = casinoLayout(CASINO_SIZE.w, CASINO_SIZE.d);
  expect(L.sconces.length).toBeGreaterThanOrEqual(4);
  for (const s of L.sconces) expect(Math.abs(Math.abs(s.x) - (CASINO_SIZE.w / 2 - 0.1))).toBeLessThan(1e-6);
  // never on top of a column, the door, the board, the console or the case
  for (const s of L.sconces) for (const c of L.columns) expect(Math.hypot(s.x - c.x, s.z - c.z)).toBeGreaterThan(0.6);
});

it("puts one light pool on each game table, inside the room", () => {
  const L = casinoLayout(CASINO_SIZE.w, CASINO_SIZE.d);
  expect(L.tablePools.map((p) => p.id).sort()).toEqual(["des", "jackpot", "poker", "roue", "roulette"]);
  for (const p of L.tablePools) {
    expect(Math.abs(p.x) + p.r).toBeLessThan(CASINO_SIZE.w / 2);
    expect(p.z).toBeLessThan(0);
    expect(p.z).toBeGreaterThan(-CASINO_SIZE.d);
  }
});
```

Read `casino-layout.ts` to find the door, board, console and case positions. Extend the first test so it also checks a minimum distance from each of them, using the layout's own fields.

- [ ] **Step 2: Run them and see them fail.** Command: `npx vitest run src/app/immersion/_lib/casino-layout.test.ts`

- [ ] **Step 3: Add `sconces` and `tablePools` to `casinoLayout`.** Skip any sconce slot that falls within 1 m of the door, the board, the console or the case. Run the test until it passes.

- [ ] **Step 4: Write the texture makers and `casino-materials.ts`.** Copy the pattern of `zelligeTexture()` in `textures.ts`. Set `colorSpace` to sRGB on colour maps and enable anisotropy where the file already does. Roughness and metalness:

| Material | Roughness | Metalness |
|---|---|---|
| carpet | 0.95 | — |
| fabric | 0.9 | — |
| walnut | 0.5 | 0.1 |
| baize | 0.95 | — |
| brass (no map) | 0.35 | 0.9, colour `#b5893b` |
| leather | 0.6 | — |
| wainscot (the walnut texture, darker tint) | 0.55 | — |

- [ ] **Step 5: Checks:** `npm run typecheck && npx vitest run src/app/immersion` should pass.

- [ ] **Step 6: Commit:** `feat(casino): the casino's carpet, walnut, baize, brass and leather, drawn in code`

---

### Task 2: Floor, walls, ceiling and sconces

**Files:**
- Modify: `src/app/immersion/_three/casino-room.ts` (`casinoShell`)
- Modify: `src/app/immersion/_three/casino-decor.ts`
- Modify: `src/app/immersion/_three/gallery-rooms.ts`, only if the shell needs one material per wall to tile correctly. Say so in the report if you change it.

**Interfaces:**
- Consumes: Task 1 (`casinoMaterials`, `L.sconces`).

- [ ] **Step 1: Floor.** Use the carpet material on the shell's floor, with `repeat` set so one star tile is about 1.2 m. The runner, the stage ring and the station rings stay visible on top.

- [ ] **Step 2: Walls.**
  - Fabric (damask) above. The tile is about 1.5 m on every wall, with no stretching between walls of different lengths.
  - A walnut wainscot from the top of the zellige band (0.6 m) up to 1.3 m on the three walls that carry the zellige band, with a brass rail (a thin box) on top.
  - The Sidi Bou Said door, the sign, the board, the console and the case stay in front, unchanged.

- [ ] **Step 3: Ceiling.**
  - Coffers: a grid of shallow walnut-dark beams (merged or instanced, a few draw calls at most) about 0.3 m below the ceiling, every 2.5–3 m.
  - A thin cyan emissive cove line around the ceiling's edge.
  - The neon circuits and lanterns stay.

- [ ] **Step 4: Sconces.** At each `L.sconces` spot, add a small brass backplate and arm with a warm emissive glass (`toneMapped: false`) and a soft glow sprite (`glowTexture`). Add no real-time light. Share one geometry and one material across all of them.

- [ ] **Step 5: Checks:** `npm run typecheck && npm run lint && npx vitest run src/app/immersion` should pass.

- [ ] **Step 6: Commit:** `feat(casino): a carpeted, panelled hall with a coffered ceiling and brass sconces`

---

### Task 3: Dressed tables under warm light

**Files:**
- Modify: `src/app/immersion/_three/casino-dice-table.ts` (the table body and tray materials)
- Modify: `src/app/immersion/_three/casino-room.ts` (the poker table's existing felt and rim; the light pools)

**Interfaces:**
- Consumes: Task 1 (`casinoMaterials`, `L.tablePools`).

- [ ] **Step 1: Dice table.**
  - The body becomes walnut, with a leather-padded front edge and brass trim along the top.
  - The tray's outer walls are walnut and its felt is baize.
  - The plates, chips, cup, dice and screen are unchanged.
  - Keep the tray's inside dimensions exactly. `dice-throw` depends on them, and its tests must still pass.

- [ ] **Step 2: Poker table (today's decor table, until the poker PR rebuilds it).** Use baize for the top, a leather rail for the torus, and walnut with brass for the pedestal.

- [ ] **Step 3: Light pools.**
  - High quality: one warm `SpotLight` (`#ffd9a0`) per pool, aimed straight down from about 3.2 m above the pool, with no shadows. Count them: at most 5, and keep the room's total of real-time lights reasonable. If the room already has many lights, share them.
  - Low quality: a soft warm emissive disc (additive, `depthWrite: false`) just above each table's top instead.

- [ ] **Step 4: Checks:** `npm run typecheck && npm run lint && npm test` should pass.

- [ ] **Step 5: Commit:** `feat(casino): the game tables in walnut, baize and brass, each under a pool of light`

---

### Task 4: Docs, proof and PR

**Files:**
- Modify: `src/app/immersion/README.md` (the room's look, `casino-materials.ts`)
- Modify: `docs/CASINO_CHALLENGE_SPEC.md` (one paragraph on the room's look)

- [ ] **Step 1: Docs.** Write one paragraph in each file, in English.

- [ ] **Step 2: Full checks.** `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` must all pass. Keep their output for the PR.

- [ ] **Step 3: Headless proof.**
  1. Before your changes, take the same shots from `origin/main`, so the PR can show before and after.
  2. Start the server: `npm start` on a free port with the dummy `DATABASE_URL`.
  3. Open Edge headless with `--remote-debugging-port=9555` and a throwaway profile.
  4. On `/immersion?debug=1&salle=casino`, take screenshots at 1280 × 800:
     - from the door looking down the aisle;
     - toward each long wall (sconces, wainscot, fabric);
     - up at the ceiling;
     - at the dice table and at the poker table.
  5. Take one shot at 360 × 740, and one with `highQuality` off if the visit exposes it (check the settings or debug hooks).
  6. Record the renderer's draw calls (`renderer.info.render.calls`, if `__musee3d` exposes it) or a frame time, before and after.
  7. Save the screenshots as `casino-look-*.png` in `C:/Users/msi/AppData/Roaming/Claude/side-session-notes/local_7be23cce-af5d-42ef-b7d7-d9da36cfd209/`, with notes in `casino-look-proof.md`.
  8. Look at the screenshots yourself and judge them honestly.

- [ ] **Step 4: Push and open the PR.** The controller does this after the final review. Run `git push origin HEAD:refs/heads/casino/salle-decor`, then `gh pr create` titled `feat(casino): a richer casino hall — carpet, panelling, coffered ceiling, dressed tables`. The body ends with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Do not merge: ask the user.
