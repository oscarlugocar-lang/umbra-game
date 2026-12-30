# UMBRA — El Gato de Sombras (Edición Play Store · v8)

Aventura indie vertical (`9:16`) de plataformas y puzles en siluetas monocromáticas estilo *Limbo*, protagonizada por **Noctis** (el gato de sombras) en su búsqueda de **Alba** a través de un bosque sumergido en el eclipse.

Construido con **HTML5 Canvas (60fps reales sin dependencias) + Web Audio procedural + Capacitor**, listo para web móvil (iOS/Android) y empaquetado `.aab` para **Google Play Store**.

## Jugar en vivo
Abre el juego directamente en móvil o escritorio:
- **GitHub Pages:** https://oscarlugocar-lang.github.io/umbra-game/?v=8

### Controles
- **Móvil (vertical 9:16, sin zoom accidental en iPhone/Android):** `◀ ▶` para moverte, `SALTAR` para saltar, `✋ JALAR` (aparece junto a una caja) para arrastrar/jalar objetos, `↻` para reaparecer en el **último checkpoint**.
- **Teclado (escritorio):** `A`/`D` o `←`/`→` mover, `Espacio`/`W`/`↑` saltar, `E`/`Shift` jalar cajas, `R` volver al último checkpoint.

## Contenido (v8 · 10 Capítulos · 30 Zonas · 30 Checkpoints · 30 Fragmentos de Luz)
Cada capítulo abarca ~3,700–4,260 px divididos en **3 zonas con climas dinámicos** (`Niebla`, `Lluvia`, `Tormenta con relámpagos`, `Ceniza`, `Nieve`, `Guarida`, `Industrial`, `Lunar`, `Eclipse`), **3 faroles de checkpoint guardados en `localStorage`** y **3 Fragmentos de Luz (`✦`)** coleccionables (al juntar `15+` desbloqueas el aura estelar de Noctis).

1. **I · El Despertar** — Niebla del Claro → Barranco de Lluvia → Acantilado de Ceniza
2. **II · Aguas Negras** — Orilla de Lluvia → Tormenta en el Dique → Estanque Sumergido (Góndola)
3. **III · El Desfiladero Roto** — Puentes de Ceniza → Cornisa Nevada (Estalactitas y Hongo) → Corredor de Hierro
4. **IV · La Fábrica de Hierro** — Prensas de Vapor → El Montacargas → Fundición en Tormenta
5. **V · El Lago del Eco** — Costa Brumosa → Isla de la Lluvia → Caverna Helada
6. **VI · Los Péndulos del Reloj** — Galería de Péndulos → Vigas en Tormenta → Cámara del Tiempo
7. **VII · La Torre Invertida** — Base de la Torre → Nivel de Tracción (`✋ JALAR`) → Almenas Nevadas
8. **VIII · La Guarida** — Hilos del Silencio → El Nido Profundo → Huida en la Tormenta
9. **IX · El Puente del Eclipse** — Puente del Abismo → Bastión del Eclipse → Mar Lunar Helado
10. **X · El Eclipse (Gran Final)** — Sendero de Sombras → Tormenta de la Cima → Santuario del Eclipse (Rescate jugable de Alba y epílogo)

## Desarrollo y validación
```bash
# Recompilar el bundle autónomo (games/umbra/www/index.html + index.html)
python3 games/umbra/build.py

# Validar geometría, física, 60fps, protección Safari iOS y los 30 checkpoints en vivo
node games/umbra/validate_levels.js
```

## Publicar en Google Play Store (Android `.aab` con Capacitor)
1. Instala dependencias y genera el proyecto nativo Android en tu PC con Android Studio:
   ```bash
   cd games/umbra
   npm install
   npx cap add android
   npx cap sync android
   ```
2. Bloquea orientación vertical en `android/app/src/main/AndroidManifest.xml` agregando `android:screenOrientation="portrait"` en `<activity android:name=".MainActivity" ...>`.
3. Abre en Android Studio:
   ```bash
   npx cap open android
   ```
4. En Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)** y súbelo a **Google Play Console**.

## Estructura del proyecto
- `index.html` & `manifest.json` — Versión publicada para GitHub Pages / PWA.
- `games/umbra/src/` — Código fuente modular (`template.html`, `chapters.js`, `engine.js`).
- `games/umbra/build.py` — Empaquetador cero-dependencias.
- `games/umbra/validate_levels.js` — Validador estático + simulador de los 30 checkpoints.
- `games/umbra/www/` & `games/umbra/capacitor.config.json` — Proyecto listo para Capacitor Android/iOS.
- `AGENTS.md`, `BIBLE.md`, `HANDOVER.md` — Documentación del flujo indie estilo xQc.
