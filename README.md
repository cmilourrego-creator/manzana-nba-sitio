# Manzana NBA · sitio

Código de [manzanabasket.com](https://manzanabasket.com/) (publicado en Netlify): percentiles, historial de partidos, análisis, lesiones y resultados de la NBA en vivo, en español.

- `index.html`: la página (HTML y CSS).
- `app.js`: el código de la página (antes iba dentro de `index.html`). Se carga con `app.js?v=vNNN`.
- `sw.js`: service worker (app instalable). Al publicar cambios, sube `VERSION` y el número `app-ver` del pie de página.
- `_headers`: cabeceras de Netlify.
- Los datos diarios se leen de `manzana-nba-datos` (GitHub).

## Estilos (Tailwind)

`tailwind.css` es Tailwind v3 compilado a partir de las clases de `index.html` (antes se generaba en el navegador con `cdn.tailwindcss.com`).
Si se agregan clases de Tailwind nuevas, hay que regenerarlo:

```
printf '@tailwind base;@tailwind components;@tailwind utilities;' > in.css
npx tailwindcss@3 -i in.css -o tailwind.css --content index.html app.js --minify
```

Y subir el número `?v=` del enlace a `tailwind.css`, `VERSION` en `sw.js` y `app-ver` en el pie de página.

## Bot de X

`bot/` + `.github/workflows/`: posts diarios en X (previa con lesiones y proyecciones, resultados y destacados). Ver `bot/README.md`.
