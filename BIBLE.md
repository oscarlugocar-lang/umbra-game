# BIBLE.md — UMBRA v3 (Pure Simple Limbo · Shadow Cat)

## Pivot Summary
- Killed v2 auto-runner/spider chase (felt buggy and overly busy).
- Built **v3** as a calm, ultra-simple, classic *Limbo*-style exploration & puzzle platformer starring a **Shadow Cat** (pointed ears, glowing eyes, swaying tail, 4-legged stride).

## Core Loop
1. Walk left/right at your own calm pace and jump cleanly in a misty monochrome forest.
2. Solve 2 classic tactile Limbo puzzles (no text walls needed):
   - **Puzzle 1:** Push a wooden crate against a tall stone ledge and climb up.
   - **Puzzle 2:** Jump a bear trap, then push a crate onto a wired pressure plate to keep a heavy stone gate open.
3. Reach the pale Moonlight Archway to complete the chapter.

## Technical & Mobile Invariants
- Native 9:16 portrait framing (`VW = 460`, ground at ~64% screen height, camera strictly centered on the cat — NEVER crops the character).
- Pointer-event multi-touch tracking (`pointerId` sets + left-zone thumb slide for `◀`/`▶` + right-zone `SALTAR`) — zero stuck keys, zero double-fires.
- Zero softlocks (crates bounded on flat floors away from pits).
- End-to-end verified in a `390×844` headless browser before shipping.
