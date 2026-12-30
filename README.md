# UMBRA — El Gato de Sombras (Edición Play Store · v16)

Aventura indie vertical (`9:16`) de plataformas, sigilo, persecuciones y puzles en siluetas atmosféricas estilo *Limbo* / *INSIDE*, protagonizada por **Noctis** (el gato de sombras) en su búsqueda de **Alba** a través de un bosque sumergido en el eclipse.

Construido con **HTML5 Canvas (60fps reales sin dependencias) + Web Audio procedural + Capacitor**, listo para web móvil (iOS/Android) y empaquetado `.aab` para **Google Play Store**.

## Jugar en vivo
- **GitHub Pages:** https://oscarlugocar-lang.github.io/umbra-game/?v=16

### Controles
- **Móvil (vertical 9:16, sin zoom accidental en iPhone/Android):** `◀ ▶` para moverte (y balancearte en cuerdas/lianas), `SALTAR` para saltar/soltar liana, `✋ JALAR` (aparece junto a una caja) para arrastrar cajas, `↻` para reaparecer en el **último checkpoint**.
- **Teclado (escritorio):** `A`/`D` o `←`/`→` mover, `Espacio`/`W`/`↑` saltar, `E`/`Shift` jalar cajas, `R` volver al último checkpoint.

## Contenido (v16 · Pulido Limbo: Cuerdas Elásticas, Persecución Justa, Poses de Salto & Háptica · 10 Niveles · 30 Stages · 40 Checkpoints)
Cada nivel abarca **~5,640–5,940 px** (**58,220 px en total**) divididos en **3 Stages distintos** unidos por **arcos de piedra**, barra superior segmentada en 3 Stages, selector directo con estrellas de dificultad (`★☆☆☆☆` a `★★★★★`) y **8 biomas visuales** (`Bosque`, `Gruta con cristales`, `Lluvia`, `Tormenta con relámpagos ramificados`, `Cumbre Nevada`, `Fábrica con chimeneas y engranajes`, `Bosque de Telarañas` y `Santuario con agujas góticas`).

### Gráficos, efectos y pasabilidad 100 % verificada
- **Atmósfera de cine indie (60 fps reales):** niebla volumétrica rasante, grano cinematográfico sutil, corona lunar con cráteres, haces de luz en checkpoints activos, luciérnagas bioluminiscentes, cáusticas en el agua, raíces colgantes bajo repisas, estela de sombra de Noctis y ondas de choque en impactos.
- **Curva de dificultad progresiva justa (Nivel I Suave → Nivel X *Limbo*):** validada automáticamente para garantizar cero solapamientos injustos, plataformas colgantes sin colisiones contra muros, fondos subacuáticos seguros para balsas y tiempos superables en cada puente y puerta cronometrada.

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
