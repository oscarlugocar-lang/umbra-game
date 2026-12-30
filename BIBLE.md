# BIBLE.md — UMBRA v5 (60fps Engine + Authentic Limbo Difficulty)

## Upgrade Goals (User Feedback)
1. **Zero Lag (Locked 60fps on Mobile):**
   - Eliminated `ctx.shadowBlur` completely (replaced with pre-rendered offscreen `glowSprite` via `drawImage`).
   - Pre-rendered offscreen sky, vignette, cloud, and film-grain textures (zero per-frame gradient/pattern allocations).
   - Batched grass blades and rain streaks into single `stroke()` draw calls.
   - Capped `dpr <= 1.5` and added fixed-timestep (`1/60s`) physics accumulator for 60Hz/90Hz/120Hz consistency.
2. **Authentic Limbo Difficulty (5 Challenging Chapters + Mid-Chapter Checkpoints):**
   - New mechanics: **Grab/Pull crates (`AGARRAR`)**, **Lethal Deep Water + Floating Buoyant Crates**, **Rolling Boulder Ambushes**, **Iron Ceiling Crushers**, **Timed Countdown Gates**, **Crate-disarms-Bear-Trap**, and **Crate-on-Moving-Lift** puzzles.
   - Every chapter now includes a mid-chapter checkpoint lantern for instant 0.55s Limbo-style trial-and-error respawn.
