#!/bin/bash
# Manzana NBA · despierta las imágenes de partidos (~/bot/og_despertar.sh, lo corre cron cada 20 min).
# GitHub se salta horarios en días de mucho uso; esto le pide la corrida «Imágenes de partidos para compartir».
# Si no falta ninguna imagen, la corrida termina en segundos sin hacer nada (el chequeo ya viene en el workflow).
# Clave: OG_TOKEN en ~/bot/.env.og (token de GitHub con permiso «Actions: lectura y escritura» SOLO para manzana-nba-sitio).
# Nunca imprime la clave. Registro: ~/bot/og_despertar.log (se recorta solo a 300 líneas).
ENV_OG="${ENV_OG:-$HOME/bot/.env.og}"
LOG="${LOG_OG:-$HOME/bot/og_despertar.log}"
API="${OG_API:-https://api.github.com}"
URL="$API/repos/cmilourrego-creator/manzana-nba-sitio/actions/workflows/og-partidos.yml/dispatches"
ahora() { date -u +%Y-%m-%dT%H:%MZ; }
anota() { echo "$(ahora) $1" >> "$LOG"; tail -n 300 "$LOG" > "$LOG.tmp" 2>/dev/null && mv "$LOG.tmp" "$LOG"; }
[ -f "$ENV_OG" ] || { anota "ERROR: falta $ENV_OG"; exit 1; }
OG_TOKEN=$(grep -E '^OG_TOKEN=' "$ENV_OG" | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
[ -n "$OG_TOKEN" ] || { anota "ERROR: OG_TOKEN vacío en $ENV_OG"; exit 1; }
# Horario NBA: de 15:00 a 09:00 UTC (12:00 a 06:00 de Chile). Fuera de eso no hay partidos que terminen.
H=${OG_HORA:-$(date -u +%H)}; H=${H#0}   # OG_HORA: solo para probar
if [ "$H" -ge 9 ] && [ "$H" -lt 15 ] && [ "${OG_SIEMPRE:-0}" != "1" ]; then exit 0; fi
COD=$(curl -s -o /dev/null -w '%{http_code}' -m 20 -X POST "$URL" \
  -H "Authorization: Bearer $OG_TOKEN" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" \
  -d '{"ref":"main"}')
case "$COD" in
  204) anota "OK: corrida pedida" ;;
  401|403) anota "ERROR $COD: la clave no sirve o no tiene permiso de Actions (revisar OG_TOKEN)" ;;
  404) anota "ERROR 404: la clave no ve el repositorio o el workflow" ;;
  000) anota "ERROR: sin conexión con GitHub" ;;
  *) anota "ERROR $COD inesperado" ;;
esac
[ "$COD" = "204" ]
