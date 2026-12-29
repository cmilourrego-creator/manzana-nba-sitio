#!/usr/bin/env bash
# v261 (velocidad paso 3): comprime app.js y los estilos de index.html en dist/ al publicar.
# Solo quita espacios, comentarios y acorta nombres internos: los archivos del repositorio quedan legibles.
# Si cualquier paso falla, ese archivo se publica tal cual (el sitio nunca queda sin publicar por esto).
# Uso: bash scripts/minificar.sh dist
D="${1:-dist}"
T="$(mktemp -d)"
if ! npm install --no-save --no-audit --no-fund --loglevel=error --prefix "$T" terser@5.51.4 lightningcss@1.33.0 >/dev/null 2>&1; then
  echo "Minificar: no se pudieron instalar las herramientas; se publica sin comprimir"; exit 0
fi
# app.js: sin renombrar funciones globales (las usan los botones del HTML)
if "$T/node_modules/.bin/terser" "$D/app.js" -c passes=2 -m --comments false -o "$T/app.js" 2>"$T/terser.log" && node --check "$T/app.js" && [ "$(wc -c < "$T/app.js")" -gt 200000 ]; then
  echo "Minificar app.js: $(wc -c < "$D/app.js") → $(wc -c < "$T/app.js") bytes"; cp "$T/app.js" "$D/app.js"
else
  echo "Minificar app.js: falló, se publica sin comprimir"; head -c 600 "$T/terser.log"
fi
# Estilos dentro de index.html (cada <style>; si un bloque falla, queda igual)
if NODE_PATH="$T/node_modules" node scripts/minificar-css.cjs "$D/index.html" "$T/index.html" && grep -q 'id="app-ver"' "$T/index.html"; then
  cp "$T/index.html" "$D/index.html"
else
  echo "Minificar CSS: falló, se publica sin comprimir"
fi
rm -rf "$T"
exit 0
