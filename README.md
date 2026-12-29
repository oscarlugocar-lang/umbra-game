# UMBRA — Indie Limbo-Style Platformer (xQc Vibe-Coding Workflow)

Juego indie de plataformas y puzles en siluetas monocromáticas (*Limbo-style*), construido con **HTML5 Canvas + Web Audio API** siguiendo el flujo de trabajo de **xQc** (`cook-mode`, `game-glossary`, checkpoints en Git y panel de ajuste en vivo `F5`).

## Cómo jugar
Abre [`games/umbra/www/index.html`](games/umbra/www/index.html) en cualquier navegador (escritorio o móvil):
- **Mover:** `A` / `D` o `←` / `→`
- **Saltar:** `W` / `↑` / `Espacio`
- **Reiniciar:** `R`
- **Live Tuning (xQc F5 Panel):** `F5` o botón `Tune F5`
- **Móvil:** botón `Táctil` en el HUD

## Zonas incluidas (Slice v1)
1. **I · El Claro Susurrante** — Foso de pinchos y caja empujable.
2. **II · La Trampa** — Trampa de oso, sierra pendular giratoria y puente de musgo que se derrumba.
3. **III · El Portal Pálido** — Roca que cae con aviso de polvo, doble péndulo desfasado y portal final.

## Empaquetar para Android / Google Play Store (Capacitor)
```bash
cd games/umbra
npm install
npx cap add android
npx cap sync android
npx cap open android
```
Desde Android Studio genera un **Android App Bundle (`.aab`) firmado** y súbelo a **Google Play Console**.

## Estructura
- `AGENTS.md` — Vocabulario de comandos (`swarm it`, `let me cook`, `aura check`, etc.) y reglas del flujo.
- `BIBLE.md` — Visión, *core loop* y alcance del juego.
- `HANDOVER.md` — Notas de traspaso entre sesiones/modelos.
- `games/umbra/` — Código fuente del juego y configuración de Capacitor.
