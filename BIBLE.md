# BIBLE.md — UMBRA v8 (Play Store Edition: 10 Expansive Multi-Zone Chapters)

## Scope Upgrade (Play Store Readiness)
- **3× Longer Handcrafted Chapters (~3,600–4,600 px each, ~40,000 px total):** Each of the 10 chapters now spans **3 distinct named zones** with live biome/weather transitions (`mist`, `rain`, `storm` with lightning + thunder, `ash`, `snow`, `spider`, `lunar`, `eclipse`).
- **Multiple Persistent Checkpoints per Chapter (3–4 Lanterns each):** Respawn always happens at the last lit Checkpoint Lantern (never back to the beginning of the level!), and progress (`chapter`, `checkpoint`, `shards`, `deaths`, `completed`) persists automatically in `localStorage` with a **"Continuar"** CTA on launch.
- **Expanded Limbo Gameplay Mechanics:**
  - **30 Collectible Light Shards (`✦ 3/chapter`)** tucked on skill jumps & high ledges for Play Store replayability (unlocks Silver Starlight Aura at 15+ shards).
  - **Giant Forest Spring Mushrooms (`springs`)** launching Noctis onto high canopy routes.
  - **Horizontal Cable Gondolas (`hLifts`)** gliding across wide abysses (carrying Noctis & crates).
  - **Falling Cave Stalactites (`icicles`)** with dust tremor telegraphs.
  - Plus all verified mechanics: Grab/Pull (`✋ JALAR`), crate-disarms-bear-trap, buoyant crates in lethal deep water, rolling boulders, iron ceiling crushers, timed countdown gates, vertical counterweight lifts, canopy spider strikes, and the Chapter X playable reunion ending.
- **Modular Source + Automated Level Solvability Validator:** `games/umbra/src/` → `build.py` → single zero-dependency bundle for GitHub Pages + Capacitor Android (`.aab` Play Store packaging).
