# Manzana NBA · sitio

Código de [manzanabasket.com](https://manzanabasket.com/): percentiles, historial de partidos, props, lesiones y resultados de la NBA en vivo, en español.

## Archivos

- `index.html`: la aplicación completa (HTML, CSS y JS).
- `manifest.json` e `icon-*.png` / `apple-touch-icon.png`: instalación como app (PWA).
- Los datos diarios vienen del repo `manzana-nba-datos`.

## Modo editor

Por defecto la página se muestra en **vista pública** (solo lectura).
Para ver los controles de edición (editar tarjeta, subir logo, sincronizar, agregar partidos):

- Activar: `https://manzanabasket.com/?editor=1` (queda recordado en ese navegador).
- Desactivar: `https://manzanabasket.com/?editor=0`.

No es una protección de seguridad: solo oculta las herramientas de edición a los visitantes.
