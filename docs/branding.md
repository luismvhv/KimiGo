# KimiGo — identidad de marca

Resumen del documento «KimiGo — Resumen de Branding e Identidad de Marca».

## Concepto
App para que occidentales aprendan japonés y kanji siguiendo el **orden natural por grados escolares japoneses**, optimizado para ser rápido, eficaz y autónomo.

**Filosofía:** que cada usuario haga suya la herramienta y se convierta, junto con la app, en su propia academia personal de japonés.

**Dirección estética:** seria, minimalista y cálida. Diseño **Japandi** (simplicidad escandinava + artesanía japonesa) y cultura visual del **período Edo** (1603–1868).

## El nombre
**KimiGo** = 君 (*kimi*, «tú», trato cálido de mentor a alumno; en Edo también «maestro, señor») + 語 (*go*, «idioma»). Corto, simétrico, fácil de pronunciar en español e inglés.

Rutas descartadas: Terakoya, Kyōiku, Juku/Kojuku, Kihon (históricas); Sumi, Washi, Shoin, Hanko (sensoriales); Youku (conflicto SEO/ASO), Jibun.

## La yema (黄身)
*Kimi* es homófono de 黄身, «yema de huevo». El guiño visual: un círculo ámbar que es a la vez yema, sol naciente y sello hanko.

## Paleta

| Token | Color | Uso |
|---|---|---|
| `--washi` | `#F7F5F0` | Fondo (papel washi, blanco hueso) |
| `--sumi` | `#1E1E1E` | Texto y trazos (tinta sumi) |
| `--wood` | `#C8B6A6` | Guías de trazo, bordes, madera clara |
| `--yolk` | `#E8A838` | Acento: progreso, racha, sellos, logros |

Modo oscuro: fondo sumi cálido (`#171615`), texto washi, mismo ámbar.

## Aplicación en la app
- **Logotipo:** círculo ámbar con 君 en tinta (`public/icons/icon.svg`); wordmark «KimiG●» con la «o» como yema.
- **Progreso:** cada grado o lección completada es una yema que toma forma dentro de un anillo de tinta (`Yolk.tsx`).
- **Microinteracciones:** el círculo dorado marca racha, tarjetas dominadas, lecciones hechas (🟡) y sellos de estación (駅スタンプ).
- **Tipografía:** sans geométrica limpia para la interfaz; mincho (serif con pincel) para kanji grandes y sellos.
- Interfaz limpia, sin ruido visual, sin vidas ni castigos.

## Pendiente (del documento)
- Eslogan: candidatos «Tu propia academia de japonés» (en uso en la app) / «Aprende kanji grado a grado».
- Verificar `kimigo.app` y perfiles en redes.
