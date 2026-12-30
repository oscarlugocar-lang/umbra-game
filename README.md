# UMBRA — El Gato de Sombras (Edición Play Store · v21)

Aventura indie vertical (`9:16`) de plataformas, sigilo, persecuciones, gravedad invertida y puzles en siluetas atmosféricas estilo *Limbo* / *INSIDE*, protagonizada por **Noctis** (el gato de sombras) en su búsqueda de **Alba** a través de un bosque sumergido en el eclipse.

Construido con **HTML5 Canvas (60fps reales sin dependencias) + Lightmap dinámico + Web Audio musical adaptativo + Capacitor**, listo para web móvil (iOS/Android) y empaquetado `.aab` para **Google Play Store**.

## Jugar en vivo
- **GitHub Pages:** https://oscarlugocar-lang.github.io/umbra-game/?v=21

### Controles
- **Móvil (vertical 9:16, sin zoom accidental en iPhone/Android):** `◀ ▶` con deslizador táctil flotante, `⚡ SOMBRA` (Destello de Sombra invulnerable), `SALTAR` (salto, salto en pared y agarre automático de cornisas), `✋ JALAR` para arrastrar cajas, `📖` Diario de Sombras, `↻` último checkpoint.
- **Teclado (escritorio):** `A`/`D` o `←`/`→` mover, `S`/`↓` agacharse, `Espacio`/`W`/`↑` saltar, `Shift`/`K`/`X` Destello de Sombra, `E` jalar cajas, `R` volver al último checkpoint.

## Contenido (v21 · Iluminación Dinámica, Destello de Sombra, Arcos Eléctricos, Gravedad Lunar & Medallas · 10 Niveles · 30 Stages · 40 Checkpoints)
Cada nivel abarca **~5,640–5,940 px** (**58,220 px en total**) divididos en **3 Stages distintos** unidos por **arcos de piedra**, barra superior segmentada en 3 Stages, **3 medallas rejugables por nivel** (`✦ 3/3`, `◈ Sin morir`, `⏱ Rápido`), **Diario de Sombras** desbloqueable y **8 biomas visuales** (`Bosque`, `Gruta con cristales`, `Lluvia`, `Tormenta con relámpagos y viento físico`, `Cumbre Nevada con ventisca`, `Fábrica con cables eléctricos`, `Bosque de Telarañas` y `Santuario con gravedad lunar invertida`).

### Gráficos, mecánicas y pasabilidad 100 % verificada
- **Atmósfera de cine indie 2026 (60 fps reales):** *Lightmap* dinámico a 1/4 de resolución donde linternas, ojos de Noctis, reflectores y arcos eléctricos perforan la penumbra; salpicaduras de lluvia en plataformas y sobre Noctis; contraluz en montañas con relámpagos; *squash & stretch* + mirada felina reactiva; cámara con zoom dinámico, *hit-stop* y música adaptativa por capas.
- **Curva de dificultad progresiva justa (Nivel I Suave → Nivel X *Limbo*):** validada automáticamente para garantizar cero solapamientos injustos, vagones de cobertura móvil, marea ascendente superable, arcos eléctricos aislables y gravedad lunar reversible.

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
