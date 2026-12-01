# Puertas de época y murallas del mapa (01/12/2026)

Encargo de María: «la muralla no está bien, la perspectiva, no solo el triangulito del tejado, es bastante más cosas.
Esto tiene que estar mucho mejor, darle una vuelta integral».

Código: `app/js/ui/screens/path-gate.js` (puerta), `path-gate-styles.js` (guiño por época), `path-wall.js` (lienzos),
`path-volume.js` (piezas en falsa 3D con la convención del paisaje), `path-art.js` (la salida). Pruebas:
`tests/mapa-puertas.test.js`. Evaluadores independientes nuevos en cada ronda (sesiones aparte que no construyeron nada ni
tocaron código), con capturas reales de las 9 puertas a 412 y 360 px, de día y de noche.

## Qué pasó con las murallas «desaparecidas»

Nunca hubo muralla en las épocas: desde el 27/11 (`62b5417`, «Camino nuevo») la entrada de cada época era un seto de
bolitas pintado en el paisaje (`seto()` de `tools/mapa_agua.py`) y la app ponía encima la puerta. La única muralla de verdad
era la de la salida (Renacimiento), dibujada aparte en `path-art.js` (`fd096eb`, 26/11). Ahora todas las épocas (y las ramas)
tienen muralla de borde a borde dibujada por la app con la misma perspectiva que su puerta, y el seto se ha quitado del
generador; el paisaje deja libre la franja de la muralla (`tools/mapa-layout.mjs`).

## Notas por ronda

| Criterio | R1 | R2 | R3 |
|---|---|---|---|
| Material 3 (equiv. web) | 8 | 8 | 8 |
| UX | 8 | 8 | 8 |
| Accesibilidad | 8 | 8 | 8 |
| Rendimiento | 9 | 9 | 9 |
| Adaptativo | 8 | 9 | 9 |
| Pulido | 7 | 7 | 8 |
| Originalidad | 9 | 8 | 9 |
| Calidad técnica | 8 | 8 | 8 |
| Veredicto | No aprobado | No aprobado | **Aprobado** |

Tres iteraciones. Sin fallos graves en ninguna.

## Ronda 1 → 2

Pegas: el filo de luna nocturno parecía costuras de un píxel que bajaban hasta el suelo; la tapia del Realismo era una banda
plana del color del prado y la de la Provenza una franja naranja; la placa casi tocaba las torres a 360 px; el interletrado
cambiaba de una época a otra; la cornisa asomaba en dos pestañas a los lados de la placa; la torrecilla de la salida rozaba la
puerta.

Cambios: filo de luna como tira estrecha y tenue solo en las aristas con luz (sin bajar al zócalo); tapia de mampuesto con
albardilla volada y contrafuertes, y tapia encalada con teja de canal y alero; puerta algo más ancha, placa con 8 px de aire,
mismo interletrado en todas y dos líneas que caben; cornisa bajo la placa; torrecilla apartada.

## Ronda 2 → 3

Pegas: los lienzos seguían sin paseo de ronda visible y la base era una sola raya de borde a borde (la puerta no se
adelantaba); el arco catenario parecía una carpa pálida; ondas y teja sin grosor; machones vacíos; números sueltos.

Cambios: la muralla va retranqueada y tiene paseo de ronda de verdad (fondo 18); la puerta se adelanta con zócalo más alto,
sombra propia y la cara lateral de la torre derecha hasta el suelo; rosca de dovelas más oscura que enmarca el medallón;
hornacinas en los machones; catenario del ancho del medallón; ondas con sombra bajo la cresta y teja con canto; constantes y
variables con nombre; prueba de que cada lienzo tiene su paseo de ronda.

## Pendiente (no bloquea; del evaluador de la ronda 3)

1. En Barroco, Postimpresionismo y Simbolismo el sendero aparece por detrás del remate de la puerta. Se probó a alargar el
   tramo recto del sendero por el arco (`GATE_RUN` en `path-layout.js`), pero cualquier valor por encima del actual supera la
   pendiente máxima del camino (`tests/camino-forma.test.js`, 0,72) en el Barroco; se deja como está.
2. De noche, algo más de contraste entre cara frontal y lateral.
3. De día, faroles más suaves (se leen como motitas).
4. Más variación en el cuerpo de la puerta (vanos, forma del arco) además del remate.
5. Realismo: algo más de sombra en albardilla y contrafuertes.
6. Ajeno a este cambio: el lector de pantalla repite «Abrir» en el medallón de la salida (`map-cue.js`).
