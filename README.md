# UMBRA — El Gato de Sombras (Edición Play Store · v9)

Aventura indie vertical (`9:16`) de plataformas y puzles en siluetas monocromáticas estilo *Limbo*, protagonizada por **Noctis** (el gato de sombras) en su búsqueda de **Alba** a través de un bosque sumergido en el eclipse.

Construido con **HTML5 Canvas (60fps reales sin dependencias) + Web Audio procedural + Capacitor**, listo para web móvil (iOS/Android) y empaquetado `.aab` para **Google Play Store**.

## Jugar en vivo
- **GitHub Pages:** https://oscarlugocar-lang.github.io/umbra-game/?v=9

### Controles
- **Móvil (vertical 9:16, sin zoom accidental en iPhone/Android):** `◀ ▶` para moverte, `SALTAR` para saltar, `✋ JALAR` (aparece junto a una caja) para arrastrar cajas, `↻` para reaparecer en el **último checkpoint**.
- **Teclado (escritorio):** `A`/`D` o `←`/`→` mover, `Espacio`/`W`/`↑` saltar, `E`/`Shift` jalar cajas, `R` volver al último checkpoint.

## Contenido (v9 · 10 Niveles · 30 Stages · 40 Checkpoints · 30 Fragmentos de Luz)
Cada nivel abarca **~5,640–5,940 px** (**58,220 px en total**) divididos en **3 Stages distintos** unidos por **arcos de piedra**, barra superior segmentada en 3 Stages, selector directo de Stages en el menú y **8 biomas visuales** (`Bosque`, `Gruta con techo de roca`, `Lluvia`, `Tormenta con rayos en el cielo`, `Cumbre Nevada con picos y estrellas`, `Fábrica con engranajes y cadenas`, `Bosque de Telarañas` y `Santuario del Eclipse`).

### Mecánicas y obstáculos variados (dificultad justa y fluida)
- **Géiseres de vapor ascendentes** (corrientes que te elevan sin peligro), **plataformas colgantes en péndulo**, **orbes fantasmales patrulleros**, **espinas retráctiles con ritmo** y **palancas de puente levadizo**.
- **Hongos gigantes saltarines**, **góndolas colgantes**, **ascensores**, **cajas empujables/jalables y balsas flotantes**, **estalactitas**, **rocas**, **prensas**, **sierras** y **arañas del dosel** con tiempos legibles y hitboxes justos.

## Desarrollo y validación
```bash
python3 games/umbra/build.py
node games/umbra/validate_levels.js
```

## Publicar en Google Play Store (Android `.aab` con Capacitor)
```bash
cd games/umbra
npm install
npx cap add android
npx cap sync android
npx cap open android
```
En `android/app/src/main/AndroidManifest.xml` agrega `android:screenOrientation="portrait"` en `<activity android:name=".MainActivity" ...>`, genera un **Android App Bundle (`.aab`) firmado** desde Android Studio y súbelo a **Google Play Console**.
