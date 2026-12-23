#!/usr/bin/env bash
# Revisa la versión del sitio antes de publicar.
#  1) Que coincida en los 4 lugares: VERSION de sw.js, la etiqueta app-ver y los dos app.js?v= de index.html.
#  2) Con una rama o commit de comparación (ej.: origin/main): si cambió algún archivo del sitio, la versión debe ser otra.
# Uso: bash scripts/revisar-version.sh [base]     Sale con error (código 1) si algo no cuadra.
set -u
cd "$(dirname "$0")/.."
mal=0
sw=$(grep -o "const VERSION = 'v[0-9]*'" sw.js | grep -o 'v[0-9]*')
et=$(grep -o 'id="app-ver">v[0-9]*' index.html | grep -o 'v[0-9]*$')
js=$(grep -o 'app\.js?v=v[0-9]*' index.html | grep -o 'v[0-9]*$' | sort -u | tr '\n' ' ' | sed 's/ $//')
njs=$(grep -o 'app\.js?v=v[0-9]*' index.html | wc -l)
echo "Versión: sw.js=${sw:-?}  app-ver=${et:-?}  app.js?v=${js:-?} (${njs} enlaces)"
if [ -z "$sw" ] || [ "$sw" != "$et" ] || [ "$sw" != "$js" ] || [ "$njs" -ne 2 ]; then
  echo "ERROR: la versión no coincide en los 4 lugares (sw.js, app-ver y los 2 app.js?v= de index.html)."
  mal=1
fi
base="${1:-}"
if [ -n "$base" ]; then
  if ! git rev-parse -q --verify "$base^{commit}" >/dev/null; then
    echo "Aviso: no encuentro '$base' para comparar; solo se revisó que coincida."
  else
    SITIO="index.html app.js sw.js tailwind.css privacidad.html manifest.json"
    cambios=$(git diff --name-only "$base" -- $SITIO | tr '\n' ' ')
    swb=$(git show "$base:sw.js" 2>/dev/null | grep -o "const VERSION = 'v[0-9]*'" | grep -o 'v[0-9]*')
    if [ -n "$cambios" ] && [ "$sw" = "$swb" ]; then
      echo "ERROR: cambiaron archivos del sitio ($cambios) pero la versión sigue en $sw igual que $base. Sube la versión."
      mal=1
    elif [ -n "$cambios" ]; then
      echo "Cambios del sitio: $cambios → versión ${swb:-?} → $sw"
    else
      echo "Sin cambios en archivos del sitio respecto de $base."
    fi
  fi
fi
[ "$mal" -eq 0 ] && echo "OK: versión revisada." 
exit $mal
