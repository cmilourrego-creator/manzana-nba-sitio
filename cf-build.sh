#!/usr/bin/env bash
# Cloudflare: publica solo los archivos de la página (no bot/, android/ ni .github/)
# Configuración en Cloudflare: comando de compilación «bash cf-build.sh», carpeta de salida «dist».
# wrangler.jsonc agrega worker/og.js, que solo cambia la vista previa al compartir enlaces ?j= y ?cmp=.
set -e
# Si la versión no coincide en sw.js e index.html, no se publica (evita teléfonos con una mezcla de versiones)
bash scripts/revisar-version.sh
rm -rf dist
mkdir -p dist/.well-known
cp index.html app.js privacidad.html robots.txt sitemap.xml tailwind.css sw.js manifest.json datos_nba.json _headers \
   favicon.ico icon-192.png icon-512.png icon-maskable-512.png \
   apple-touch-icon.png apple-touch-icon-precomposed.png og-manzana.png defpos.json zonas.json novatos.json jugadores.json dist/
# defpos.json, zonas.json y novatos.json: copias fijas de respaldo («Cómo defiende el rival» 25-dic, zonas de tiro 29-dic, novatos y números de jugadores para las caras 31-dic) por si /api/ no responde
cp .well-known/assetlinks.json dist/.well-known/
# v290: copias de respaldo frescas en cada publicación (si GitHub no responde, la página usa estas). Si la descarga falla
# o viene rara, queda la copia del repositorio (datos_nba.json) o ninguna (lesiones.json: la página pasa al parte de ESPN).
RAW=https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main
if curl -sf -m 30 -o /tmp/cf-datos.json "$RAW/datos_nba.json" && node -e "const d=JSON.parse(require('fs').readFileSync('/tmp/cf-datos.json','utf8'));if(!Array.isArray(d.jugadores)||d.jugadores.length<300)process.exit(1)" 2>/dev/null; then cp /tmp/cf-datos.json dist/datos_nba.json; echo "Respaldo datos_nba.json: fresco"; else echo "Respaldo datos_nba.json: el del repositorio"; fi
if curl -sf -m 30 -o /tmp/cf-les.json "$RAW/lesiones.json" && node -e "const d=JSON.parse(require('fs').readFileSync('/tmp/cf-les.json','utf8'));if(!Array.isArray(d.items)||!d.items.length)process.exit(1)" 2>/dev/null; then cp /tmp/cf-les.json dist/lesiones.json; echo "Respaldo lesiones.json: fresco"; else echo "Respaldo lesiones.json: sin copia"; fi
echo "Listo: $(ls dist | wc -l) archivos en dist/"
# v261: código y estilos comprimidos (más liviano en el celular); si falla, se publica sin comprimir
bash scripts/minificar.sh dist
# v275: dependencias del programa de Cloudflare (SDK de Anthropic para el bot de estado). Se reintenta una vez.
if [ -z "$VERCEL" ]; then (cd worker && (npm ci --no-audit --no-fund --loglevel=error || (sleep 5 && npm ci --no-audit --no-fund --loglevel=error))); fi
# En Vercel (copia de prueba) no se generan las vistas previas de compartir: las sirve solo manzanabasket.com
if [ -n "$VERCEL" ]; then echo "Vercel: listo sin vistas previas"; exit 0; fi

# Vista previa al compartir: una imagen por jugador (dist/og/j/<id>.jpg) y el índice dist/og/datos.json.
# Si algo falla aquí, el sitio se publica igual con la vista previa general de siempre.
# El resultado queda en dist/og-estado.txt (versiones, respuesta de ESPN y errores; sin datos privados).
LOG=og-log.txt
{
  echo "Compilación: $(date -u +%Y-%m-%dT%H:%MZ) · node $(node -v 2>&1) · npm $(npm -v 2>&1)"
  echo "ESPN equipos: $(curl -s -o /dev/null -m 20 -w '%{http_code}' https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams 2>&1)"
  echo "ESPN fotos: $(curl -s -o /dev/null -m 20 -w '%{http_code}' 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/1966.png&w=740&h=540' 2>&1)"
} > "$LOG"
# Números del día (la misma base que usa la página); si no responde, la copia del repositorio
DATOS=datos_nba.json
if curl -sf -m 30 -o og-datos.json https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/datos_nba.json && node -e "JSON.parse(require('fs').readFileSync('og-datos.json','utf8')).jugadores.length" 2>/dev/null; then DATOS=og-datos.json; fi
echo "Datos: $DATOS" >> "$LOG"
if (cd og && npm ci --no-audit --no-fund --loglevel=error) >> "$LOG" 2>&1 && timeout 600 node og/generar.mjs dist "$DATOS" >> "$LOG" 2>&1; then
  echo "Vista previa: $(ls dist/og/j 2>/dev/null | wc -l) imágenes de jugadores" | tee -a "$LOG"
else
  echo "Vista previa: no se generó, código $? (el sitio se publica igual)" | tee -a "$LOG"
  rm -rf dist/og
fi
tail -c 4000 "$LOG" > dist/og-estado.txt
cat "$LOG"
