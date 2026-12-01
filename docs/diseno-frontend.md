# Guía de diseño del frontend

Aprobada por la responsable el 2026-12-01. Es **obligatoria** para todas las
pantallas. Los colores salen de la web de Xarxatec (https://xarxatec.com/ y su
página de Xarxatec Activa). Los marcados como *derivado* son versiones más
oscuras de un color de Xarxatec, para que el texto cumpla el contraste mínimo
de accesibilidad (WCAG AA, 4,5:1).

Objetivo: una app **funcional, bien organizada, atractiva y de buena lectura**.

## Paleta (variables CSS)

| Variable | Color | Origen | Uso | Contraste |
|---|---|---|---|---|
| `--navy` | `#1a203c` | Xarxatec | Cabecera, menú, pie y títulos | 16,0:1 sobre blanco |
| `--ink` | `#303133` | Xarxatec | Texto principal | 13,0:1 sobre blanco |
| `--muted` | `#4e4b66` | Xarxatec | Textos secundarios (fechas, ayudas, datos de tarjeta) | 8,3:1 sobre blanco |
| `--teal` | `#3dafa8` | Xarxatec | Fondo de botones principales y filtros activos, **con texto marino** | 6,0:1 con texto marino |
| `--teal-hover` | `#30a29b` | Xarxatec | Hover de botones principales | — |
| `--link` | `#1f7a75` | derivado | Enlaces y contorno de foco | 5,1:1 sobre blanco |
| `--glow` | `#00e3cb` | Xarxatec | **Solo sobre marino**: opción activa del menú y resaltados | 9,8:1 sobre marino |
| `--accent` | `#e7034b` | Xarxatec Activa | Cifras destacadas y botones de acciones delicadas, con texto blanco | 4,65:1 con texto blanco |
| `--error` | `#c40040` | derivado | Mensajes de error | 6,1:1 sobre blanco |
| `--success` | `#1a7f45` | derivado | Confirmaciones | 5,0:1 sobre blanco |
| `--warning` | `#ffc42e` | Xarxatec | Avisos: borde o fondo, con texto marino | 10,0:1 con texto marino |
| `--bg` | `#ffffff` | Xarxatec | Tarjetas y superficies | — |
| `--bg-alt` | `#f4f4f4` | Xarxatec | Fondo de página y secciones alternas | — |
| `--border` | `#eaeaea` | Xarxatec | Bordes de tarjetas, tablas y campos | — |

## Reglas de uso

- **Nunca texto blanco sobre turquesa** (`#3dafa8`): solo alcanza 2,7:1.
- **El turquesa claro (`#00e3cb`), solo sobre marino.**
- **El magenta, con medida:** cifras destacadas y acciones sin vuelta atrás
  (p. ej. "Borrar mis datos"). Los errores usan `--error`, siempre con texto,
  nunca solo color.
- **No usar `#777777`** para texto (4,48:1, no llega al mínimo): usar `--muted`.
- **Fondo de página `--bg-alt` y tarjetas blancas** con borde `--border`.
- **Foco siempre visible:** contorno de 3 px en `--link` con separación de 2 px.
- **Objetivos táctiles de al menos 44 px** de alto en botones y enlaces de acción.

## Tipografía

- **Raleway** (Google Fonts), la misma que xarxatec.com, con alternativa
  `"Segoe UI", system-ui, sans-serif`.
- Títulos en 700 y color `--navy`. Texto a 16–17 px en 400–500, interlineado 1,6.
- Activar **números alineados** (`font-variant-numeric: lining-nums`, y
  `tabular-nums` en tablas): Raleway trae por defecto números de estilo antiguo.

## Componentes base

- **Cabecera:** fondo `--navy`, nombre de la app en blanco, enlaces en
  `#c9ccd8`; la opción activa en blanco con subrayado inferior `--glow`.
- **Card de alumno:** fondo blanco, borde `--border`, radio 8 px; nombre en
  `--navy`, datos en `--muted`, skills como etiquetas (`#e3f4f2` con texto
  marino); botón principal "Ver ficha" y enlace "Contactar".
- **Botones:** principal (`--teal` + texto marino), secundario (blanco con borde
  marino de 2 px), destructivo (`--accent` + texto blanco, siempre con
  confirmación).
- **Mensajes:** borde izquierdo de 4 px y fondo suave del color de estado
  (éxito, aviso, error), con texto que explique qué ha pasado.

Vista previa de referencia publicada para la responsable: "Paleta Talento Activa".
