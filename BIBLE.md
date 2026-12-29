# BIBLE.md — UMBRA (Indie Limbo-Style Platformer)

## Pitch
A monochrome silhouette puzzle-platformer set in a misty, haunted forest. Guide a glowing-eyed shadow child across 3 handcrafted zones using coyote-time platforming, pushable crates, bear traps, swinging pendulum blades, and falling boulders.

## Core Loop
1. **Observe**: Read the silhouette hazards (value hierarchy: crisp black foreground, glowing eyes, pale fog highlights).
2. **Move & Solve**: Run, jump, push/pull crates, and time traps with crisp controls.
3. **Fail Fast**: Die dramatically (hit-stop, shake, sparks/shadow burst) and respawn instantly at the zone checkpoint.
4. **Reach the Beacon**: Clear all 3 zones to complete the slice.

## Active Slice (v1)
- **Zone 1**: Whispering Hollow (controls + crate step + spike pit)
- **Zone 2**: The Snare (bear trap + swinging pendulum blade + crumbling ledge)
- **Zone 3**: The Pale Gate (dual pendulums + crate bridge + falling boulder + exit beacon)

## Tech & Play Store Path
- Built as a zero-dependency **HTML5 Canvas + Web Audio API** game with responsive touch controls so it runs both in the Antigravity Preview pane and inside an Android WebView.
- Packaging path for Google Play Store: wrap `games/umbra/www/` with **Capacitor** (`@capacitor/android`) → build signed `.aab` → upload to **Google Play Console**. (Note: Google AI Studio cannot upload directly to Play Store; it's used for Gemini prototyping/code generation.)

## Parked "Later" List
- More zones (water currents, spider boss, gravity flips, ladders/ropes)
- Real Foley audio recordings / ElevenLabs SFX
- Achievements, haptic feedback (`@capacitor/haptics`), Play Billing
- Signed Android release keystore & Play Store store listing assets
