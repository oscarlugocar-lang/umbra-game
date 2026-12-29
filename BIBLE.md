# BIBLE.md — UMBRA v2 (Vertical Limbo × Badland Atmospheric Runner)

## Verdict & Pivot (Cook Mode / Aura Check)
- Killed v1 D-pad layout (`ZERO AURA`, camera cropped character in portrait, unclear gameplay).
- Rebuilt from scratch as a **native 9:16 vertical one-finger atmospheric runner** inspired by *Limbo* × *Badland*.

## Core Loop
1. **Run & Read**: Your glowing-eyed shadow silhouette auto-runs across a high-contrast misty forest path while a giant procedural Limbo spider stalks from the left shadow edge.
2. **One-Finger Controls**:
   - **Tap** = Jump (variable height, coyote time, input buffer)
   - **Hold in air** = Shadow Float / Glide (Badland-style controlled descent)
   - **Swipe Down** = Shadow Roll (fast-fall + slide under low saw blades + smash cracked crates)
3. **Telegraphed Hazards & Illuminated Levers**: Every hazard has unmistakable silhouette contrast and telegraph cues. Glowing levers send a light pulse along a visible cable to open spiked gates ahead.
4. **3 Handcrafted Acts + Instant Checkpoint Respawn**:
   - **Act I · El Despertar** (`0m – 420m`) — Diegetic onboarding (jump, float, roll, lever-gate)
   - **Act II · Las Sierras** (`420m – 900m`) — Low saws, crumbling bridges, chained levers, cracked barriers
   - **Act III · La Cacería** (`900m – 1450m`) — Aggressive spider chase, falling boulders, abyssal gaps, Pale Portal escape

## Camera & Mobile Invariants
- Playfield width (`VW = 450`) is ALWAYS 100% visible horizontally on any portrait screen — zero cropping, zero black bars (sky extends upward, abyss extends downward).
- Player stays anchored near `x = 118` (~26% width), guaranteeing ~74% clear lookahead.
- GitHub Pages links always include cache-busting query `?v=N`.
