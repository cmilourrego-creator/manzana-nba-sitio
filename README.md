# Manzana NBA · sitio

Código de [manzanabasket.com](https://manzanabasket.com/) (publicado en Netlify): percentiles, historial de partidos, análisis, lesiones y resultados de la NBA en vivo, en español.

- `index.html`: la aplicación completa.
- `sw.js`: service worker (app instalable). Al publicar cambios, sube `VERSION` y el número `app-ver` del pie de página.
- `_headers`: cabeceras de Netlify.
- Los datos diarios se leen de `manzana-nba-datos` (GitHub).
