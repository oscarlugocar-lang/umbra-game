# UMBRA — El Gato de Sombras (Edición Play Store · v10)

Aventura indie vertical (`9:16`) de plataformas y puzles en siluetas monocromáticas estilo *Limbo*, protagonizada por **Noctis** (el gato de sombras) en su búsqueda de **Alba** a través de un bosque sumergido en el eclipse.

Construido con **HTML5 Canvas (60fps reales sin dependencias) + Web Audio procedural + Capacitor**, listo para web móvil (iOS/Android) y empaquetado `.aab` para **Google Play Store**.

## Jugar en vivo
- **GitHub Pages:** https://oscarlugocar-lang.github.io/umbra-game/?v=10

### Controles
- **Móvil (vertical 9:16, sin zoom accidental en iPhone/Android):** `◀ ▶` para moverte, `SALTAR` para saltar, `✋ JALAR` (aparece junto a una caja) para arrastrar cajas, `↻` para reaparecer en el **último checkpoint**.
- **Teclado (escritorio):** `A`/`D` o `←`/`→` mover, `Espacio`/`W`/`↑` saltar, `E`/`Shift` jalar cajas, `R` volver al último checkpoint.

## Contenido (v10 · 10 Niveles · 30 Stages · 40 Checkpoints · Dificultad Progresiva)
Cada nivel abarca **~5,640–5,940 px** (**58,220 px en total**) divididos en **3 Stages distintos** unidos por **arcos de piedra**, barra superior segmentada en 3 Stages, selector directo de Stages con estrellas de dificultad (`★☆☆☆☆` a `★★★★★`) y **8 biomas visuales** (`Bosque`, `Gruta`, `Lluvia`, `Tormenta con rayos`, `Cumbre Nevada`, `Fábrica`, `Bosque de Telarañas` y `Santuario del Eclipse`).

### Curva de dificultad progresiva (Nivel I Suave → Nivel X *Limbo*)
- **Escalado real por nivel:** el tiempo de caída de puentes (`0.85s → 0.38s`), el aviso y velocidad de arañas (`0.95s → 0.48s`), las estalactitas (`0.85s → 0.40s`), la cadencia de prensas y espinas, la velocidad de sierras, orbes, rocas y plataformas colgantes, y la precisión de los hitboxes suben de forma continua del Nivel I al Nivel X.
- **Densidad y combos crecientes:** el Nivel I introduce las mecánicas con calma, los niveles intermedios (IV–VII) combinan prensas, sierras, puzles y placas cronometradas, y los niveles finales (VIII–X) presentan auténticos tramos estilo *Limbo* con checkpoints guardados en cada zona.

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
