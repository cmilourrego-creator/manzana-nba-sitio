#!/usr/bin/env bash
# Cloudflare: publica solo los archivos de la página (no bot/, android/ ni .github/)
# Configuración en Cloudflare: comando de compilación «bash cf-build.sh», carpeta de salida «dist».
# wrangler.jsonc agrega worker/og.js, que solo cambia la vista previa al compartir enlaces ?j= y ?cmp=.
set -e
rm -rf dist
mkdir -p dist/.well-known
cp index.html app.js privacidad.html robots.txt sitemap.xml tailwind.css sw.js manifest.json datos_nba.json _headers \
   favicon.ico icon-192.png icon-512.png icon-maskable-512.png \
   apple-touch-icon.png apple-touch-icon-precomposed.png og-manzana.png dist/
cp .well-known/assetlinks.json dist/.well-known/
echo "Listo: $(ls dist | wc -l) archivos en dist/"

# Vista previa al compartir: una imagen por jugador (dist/og/j/<id>.jpg) y el índice dist/og/datos.json.
# Si algo falla aquí, el sitio se publica igual con la vista previa general de siempre.
if (cd og && npm ci --no-audit --no-fund --loglevel=error) && timeout 600 node og/generar.mjs dist datos_nba.json; then
  echo "Vista previa: $(ls dist/og/j 2>/dev/null | wc -l) imágenes de jugadores"
else
  rm -rf dist/og
  echo "Vista previa: no se generó (el sitio se publica igual)"
fi
