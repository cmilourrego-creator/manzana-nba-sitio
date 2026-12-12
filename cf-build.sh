#!/usr/bin/env bash
# Cloudflare Pages: publica solo los archivos de la página (no bot/, android/ ni .github/)
# Configuración en Cloudflare: comando de compilación «bash cf-build.sh», carpeta de salida «dist».
set -e
rm -rf dist
mkdir -p dist/.well-known
cp index.html privacidad.html robots.txt sitemap.xml tailwind.css sw.js manifest.json datos_nba.json _headers \
   favicon.ico icon-192.png icon-512.png icon-maskable-512.png \
   apple-touch-icon.png apple-touch-icon-precomposed.png og-manzana.png dist/
cp -r fonts dist/
cp .well-known/assetlinks.json dist/.well-known/
echo "Listo: $(ls dist | wc -l) archivos en dist/"
