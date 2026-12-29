# AGENTS.md — xQc Vibe-Coding Game Dev Workflow

This workspace replicates xQc's AI-assisted game-dev workflow with the engineering guardrails learned from his December 2026 streams (voice-first context, custom command shorthand, multi-agent swarms, multimodal references, fun-first prototyping, and Git recovery).

## Command Shorthand (Skills Installed)

Use these exact phrases naturally — the matching installed skill activates automatically:

| Phrase | Skill | What it does |
|---|---|---|
| `"swarm it"` | `swarm` | Split independent tasks across parallel subagents and merge into one verified result. |
| `"swarm everything"` | `swarm-everything-ultra-mode` | Standing teams/departments, checkpoints, showroom, and proof updates for the whole session. |
| `"super mega ultra cook"` | `super-overload` | Max throughput: more agents, numbered variants, blind bakeoffs (bounded safely). |
| `"let me cook"` | `cook-mode` | Build loop: shrink to core loop, ship tiny playable slice zone by zone, bones before polish, revert fast if it sucks. |
| `"spawn me in"` | `narrate-it` | Play-test loop: turn live narration into a numbered fix list, route fixes to owners, return a fresh verified build. |
| `"absolute cinema"` / `"garbage"` | `good-cop-bad-cop` | Review loop: numbered variants, roll-call verdicts, freeze & breed hits, redo misses from a new angle. |
| `"translate my slop"` | `translator` | Convert rough/unstructured ideas into exact domain/game-dev terms before building. |
| `"aura check"` / `"no aura"` | `aura-check` | Judge whether working output actually feels hype, intense, and alive — replace flat defaults. |
| `"game glossary"` / `"rendering stack"` | `game-glossary` | Apply clustered game-dev vocabulary (lighting, PBR, geometry, camera, animation, VFX, juice, audio, perf). |

## Core Rules

1. **Fun first, graphics second**: Validate the core gameplay loop with greyboxes before spending time on shaders, lighting, or polish.
2. **Kill bad ideas fast**: If a prototype isn't fun, revert or delete it cleanly with Git rather than endlessly patching it.
3. **Git checkpoint before big changes**: Commit every playable milestone. Use `git worktree` (or separate files per agent) when swarming so parallel agents don't overwrite each other.
4. **Show, don't just tell**: Prefer screenshots, sketches, reference clips, and live playable builds over abstract descriptions.
5. **Live tuning**: Expose adjustable gameplay parameters (speed, accel, jump, camera FOV, gravity, enemy rate) in a quick debug panel (`F5` or toggleable HUD) so the user can feel changes immediately.
6. **Handover discipline**: When switching models, agents, or sessions, update `HANDOVER.md` with the current goal, changes, checks run, and what's left.
7. **Budget & concurrency safety**: Only parallelize truly independent work. Don't put 20 agents on the same file.
