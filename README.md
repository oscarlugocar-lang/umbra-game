# UMBRA — El Gato de Sombras (Edición Play Store · v24)

Aventura indie vertical (`9:16`) de plataformas, sigilo, persecuciones, exploración con retorno, gravedad invertida y puzles en siluetas atmosféricas estilo *Limbo* / *INSIDE*, protagonizada por **Noctis** (el gato de sombras) y **Chispa** (eco luminoso de **Alba**) a través de 12 capítulos (~45 min de campaña real).

Construido con **HTML5 Canvas (60fps reales sin dependencias) + Lightmap dinámico + Web Audio musical adaptativo + Capacitor**, listo para web móvil (iOS/Android) y empaquetado `.aab` para **Google Play Store**.

## Jugar en vivo
- **GitHub Pages:** https://oscarlugocar-lang.github.io/umbra-game/?v=24

### Controles
- **Móvil (vertical 9:16, sin zoom accidental en iPhone/Android):** `◀ ▶` con deslizador táctil flotante, `✦ ECO` (enviar a Chispa a sellos lunares, válvulas o aturdir arañas/fuegos fatuos), `⚡ SOMBRA` (Destello de Sombra invulnerable que rompe muros agrietados), `SALTAR` (salto, salto en pared y agarre automático de cornisas), `✋ JALAR` para arrastrar cajas, `📖` Diario de Sombras, `↻` último checkpoint.
- **Teclado (escritorio):** `A`/`D` o `←`/`→` mover, `S`/`↓` agacharse, `Espacio`/`W`/`↑` saltar, `F` enviar a Chispa (`✦ ECO`), `Shift`/`K`/`X` Destello de Sombra, `E` jalar cajas, `R` volver al último checkpoint.

## Contenido (v24 · 12 Niveles · 36 Stages · 48 Checkpoints · 36 Fragmentos · 36 Medallas · ~45 min)
Cada nivel abarca **~5,640–5,940 px** (**69,840 px en total**) divididos en **3 Stages distintos** unidos por **arcos de piedra**, barra superior segmentada en 3 Stages, **progresión de habilidades en altares** (Chispa en Nivel II, Destello de Sombra en Nivel III), **3 medallas rejugables por nivel** (`✦ 3/3`, `◈ Sin morir`, `⏱ Rápido`), **Diario de Sombras** desbloqueable y **8 biomas visuales** (`Bosque`, `Gruta con cristales`, `Lluvia`, `Tormenta con relámpagos y viento físico`, `Cumbre Nevada con ventisca`, `Fábrica con cables eléctricos`, `Bosque de Telarañas` y `Santuario con gravedad lunar invertida`).

### Gráficos, mecánicas y pasabilidad 100 % verificada
- **Atmósfera de cine indie 2026 (60 fps reales):** *Lightmap* dinámico a 1/4 de resolución donde linternas, Chispa, altares, ojos de Noctis, reflectores y arcos eléctricos perforan la penumbra; murales lunares y jaulas vacías de narrativa ambiental; salpicaduras de lluvia; *squash & stretch* + mirada felina reactiva; cámara con paneo cinemático y zoom dinámico; *hit-stop* y música adaptativa por capas.
- **Interacción con el mapa, retorno y curva justa (Nivel I Suave → Nivel XII *Limbo*):** validada automáticamente en los **48 checkpoints** — incluye portones Eclipse multi-sello con cables luminosos, cámaras inundables con válvulas hidráulicas, cajas de hierro con gravedad invertida y placas en el techo, muros agrietados destruibles, vagones de cobertura móvil y marea ascendente.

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
