#!/bin/bash
# Revisión diaria de Manzana NBA (la corre Claude con una tarea programada). Pocas líneas: ✅ bien, ⚠️ revisar.
# No necesita claves; si existe el token de avisos en el scratchpad, también revisa los avisos.
R=cmilourrego-creator; M=https://manzanabasket.com; ESPN=https://site.api.espn.com/apis/site/v2/sports/basketball/nba
ok() { echo "✅ $*"; }; mal() { echo "⚠️ $*"; }
# 1) Sitio: versión en línea = versión de main
VL=$(curl -s -m 20 "$M/?x=$RANDOM" | grep -o 'app-ver">v[0-9]*' | cut -d'>' -f2)
VM=$(gh api "repos/$R/manzana-nba-sitio/contents/sw.js?ref=main" --jq .content 2>/dev/null | base64 -d 2>/dev/null | grep -o "VERSION = 'v[0-9]*" | grep -o "v[0-9]*")
[ -n "$VL" ] && [ "$VL" = "$VM" ] && ok "sitio $VL" || mal "sitio: en línea ${VL:-SIN RESPUESTA}, main ${VM:-?}"
# 2) ESPN
D=$(TZ=America/New_York date +%Y%m%d)
curl -s -m 20 "$ESPN/scoreboard?dates=$D" | python3 -c "
import sys,json
try:
  st=[e['status']['type']['state'] for e in json.load(sys.stdin)['events']]
  print('✅ ESPN hoy: %d partidos (%d en vivo, %d finales, %d por jugar)'%(len(st),st.count('in'),st.count('post'),st.count('pre')))
except Exception as e: print('⚠️ ESPN no responde:', e)"
# 2b) v273: las otras fuentes de ESPN que usa la página (antes solo se miraba el marcador)
for X in "posiciones|https://site.api.espn.com/apis/v2/sports/basketball/nba/standings|entries" "lesiones|$ESPN/injuries|injuries"; do
  N=${X%%|*}; U=${X#*|}; U=${U%|*}; K=${X##*|}
  C=$(curl -s -m 20 -o /tmp/mz-espn-x.json -w "%{http_code}" "$U"); grep -q "\"$K\"" /tmp/mz-espn-x.json 2>/dev/null && [ "$C" = 200 ] && ok "ESPN $N responde" || mal "ESPN $N: respuesta $C (la página reintenta y usa la copia guardada)"
done
# 3) Bots de GitHub: fallos en 24 h
DESDE=$(date -u -d '-24 hours' +%Y-%m-%dT%H:%M:%SZ)
F=$(gh api "repos/$R/manzana-nba-sitio/actions/runs?per_page=100&created=>$DESDE" --jq '[.workflow_runs[]|select(.conclusion=="failure" or .conclusion=="timed_out")|.name]|group_by(.)|map(.[0]+" ×"+(length|tostring))|join(", ")' 2>/dev/null)
[ -z "$F" ] && ok "bots de GitHub sin fallos (24 h)" || mal "bots con fallos (24 h): $F"
# 4) VM: lesiones.json fresco (lo arma la VM cada 10 min) y datos del día
curl -s -m 20 "https://raw.githubusercontent.com/$R/manzana-nba-datos/main/lesiones.json?x=$RANDOM" > /tmp/mz-les.json
curl -s -m 20 "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries" > /tmp/mz-espn-inj.json
python3 - <<'PY'
import json,datetime
# Solo es alarma si ESPN tiene reportes más nuevos que lo último del canal: una noche sin noticias es normal
try:
  ahora=datetime.datetime.now(datetime.timezone.utc); iso=lambda x: datetime.datetime.fromisoformat(x.replace('Z','+00:00'))
  g=iso(json.load(open('/tmp/mz-les.json'))['generado']); m=(ahora-g).total_seconds()/60
  try:
    e=max(iso(i['date'] if len(i['date'])>17 else i['date'].replace('Z',':00Z')) for t in json.load(open('/tmp/mz-espn-inj.json'))['injuries'] for i in t['injuries'] if i.get('date'))
    atraso=(e-g).total_seconds()/60
  except Exception: e=None; atraso=0
  if m<360 or atraso<90: print('✅', 'VM lesiones.json: último cambio hace %d min'%m + ('' if m<360 else ' (ESPN tampoco tiene reportes nuevos: noche tranquila)'))
  else: print('⚠️', 'VM lesiones.json sin cambios hace %d min, pero ESPN tiene reportes de hace %d min (revisar la VM y el bot traductor)'%(m,(ahora-e).total_seconds()/60))
except Exception as x: print('⚠️ lesiones.json no se pudo leer:', x)
PY
gh api "repos/$R/manzana-nba-datos/commits?per_page=1" --jq '.[0]|.commit.committer.date+" "+.commit.message' 2>/dev/null | python3 -c "
import sys,datetime
# Se mira la HORA del último envío (no la fecha del mensaje, que la VM pone en UTC y puede ir un día adelante de Chile)
t,_,m=sys.stdin.read().strip().partition(' ')
try: h=(datetime.datetime.now(datetime.timezone.utc)-datetime.datetime.fromisoformat(t.replace('Z','+00:00'))).total_seconds()/3600
except Exception: h=99
print(('✅' if h<26 else '⚠️'), 'VM datos del día:', m or 'sin dato', '(hace %d h)'%h if h<26 else '(sin datos nuevos hace %d h; corren a las 9:00 de la VM)'%h)"
# 5) Avisos (worker de Cloudflare)
T=/tmp/claude-0/s/248823189911/scratchpad/envio-token.txt
if [ -f $T ]; then curl -s -m 20 -X POST -H "Authorization: Bearer $(cat $T)" "$M/api/push/ultimo" | python3 -c "
import sys,json
try:
  u=json.load(sys.stdin).get('ultimo') or {}; e=u.get('errores') or []
  print(('✅' if not e else '⚠️'), 'avisos: revisión', u.get('t','?')[:16], '· errores', len(e), ('· '+'; '.join(map(str,e)))[:160] if e else '')
except Exception as x: print('⚠️ avisos: no responde', x)"
# 5b) Guardia del servidor (v267): problemas abiertos y visitas de ayer
curl -s -m 20 -X POST -H "Authorization: Bearer $(cat $T)" "$M/api/push/ultimo" | python3 -c "
import sys,json
try:
  d=json.load(sys.stdin); g=(d.get('guardia') or {}).get('p') or {}; v=d.get('visitas')
  if 'guardia' not in d: print('· guardia: aún no publicada')
  elif g: print('⚠️ guardia: ' + ' | '.join(x.get('txt','?') for x in g.values())[:300])
  else: print('✅ guardia: sin problemas abiertos')
  if v: print('· visitas %s: %s personas, %s visitas · canal %s'%(v.get('dia'),v.get('personas'),v.get('visitas'),v.get('canal')))
except Exception as x: print('⚠️ guardia: no responde', x)"; fi
# 5c) v273: lo que vio la gente: «no cargó», fallas de la página y reportes de error enviados con el botón
# v280: alarma solo por lo NUEVO desde la revisión anterior (se guarda la foto en $HOME/.manzana-revision-errores.json),
# y los «red:» no cuentan: son personas rescatadas por el respaldo (vieron todo bien)
if [ -f $T ]; then curl -s -m 20 -X POST -H "Authorization: Bearer $(cat $T)" "$M/api/push/ultimo" | python3 -c "
import sys,json,os,time
F=os.path.expanduser('~/.manzana-revision-errores.json')
try:
  d=json.load(sys.stdin); e=d.get('errores24')
  if e is None: print('· errores de la gente (24 h): aún no publicado'); raise SystemExit
  ahora={str(x['msg']):x['n'] for x in e}
  try: prev=json.load(open(F)); antes=prev.get('e') or {}; hace=round((time.time()-prev.get('t',0))/3600,1)
  except Exception: antes=None; hace=None
  json.dump({'t':time.time(),'e':ahora},open(F,'w'))
  # nuevo = lo que subió desde la revisión anterior (la primera vez se usan las 24 h)
  nuevo={m:(n-(antes.get(m,0) if antes is not None else 0)) for m,n in ahora.items()}; nuevo={m:n for m,n in nuevo.items() if n>0}
  resc=sum(n for m,n in nuevo.items() if m.startswith('red:'))
  senal=sum(n for m,n in nuevo.items() if 'sin conexión' in m or 'sin internet' in m)
  rep=[m for m in nuevo if m.startswith('reporte de usuario')]
  fallas={m:n for m,n in nuevo.items() if not m.startswith('red:') and 'sin conexión' not in m and 'sin internet' not in m}
  desde=('desde la revisión anterior (hace %s h)'%hace) if antes is not None else 'en 24 h (primera revisión)'
  lista='; '.join('%s ×%d'%(m,n) for m,n in sorted(fallas.items(),key=lambda x:-x[1]))[:300]
  extra=(' · rescatados por el respaldo: %d'%resc if resc else '')+(' · señal del teléfono: %d'%senal if senal else '')
  if rep or sum(fallas.values())>=3 or senal>=12: print('⚠️ errores de la gente %s: %s%s'%(desde,lista or 'muchos de señal',extra))
  elif fallas: print('✅ errores de la gente %s: sueltos · %s%s'%(desde,lista,extra))
  else: print('✅ errores de la gente %s: ninguna falla%s'%(desde,extra))
except SystemExit: pass
except Exception as x: print('⚠️ errores de la gente: no responde', x)"; fi
# 6) Imágenes de partidos: finales de ayer con imagen
DA=$(TZ=America/New_York date -d '-1 day' +%Y%m%d)
IDS=$(curl -s -m 20 "$ESPN/scoreboard?dates=$DA" | python3 -c "import sys,json; print(','.join(e['id'] for e in json.load(sys.stdin)['events'] if e['status']['type'].get('completed')))" 2>/dev/null)
if [ -n "$IDS" ]; then curl -s -m 20 "$M/api/og/estado?ids=$IDS" | python3 -c "
import sys,json
n=len('$IDS'.split(','))
try: h=json.load(sys.stdin).get('hay',{}); f=sum(1 for v in h.values() if v=='final'); print(('✅' if f==n else '⚠️'), 'imágenes de partidos de ayer: %d de %d'%(f,n))
except Exception as e: print('⚠️ imágenes de partidos: no responde', e)"; else ok "imágenes de partidos: ayer no hubo partidos"; fi
# 7) «Sin él» (desde el 26 dic)
curl -s -m 20 "$M/api/sinel.json" | python3 -c "
import sys,json,datetime
try:
  d=json.load(sys.stdin)
  if not d.get('j'): print('· «Sin él» aún no publicado'); raise SystemExit
  h=(datetime.datetime.now(datetime.timezone.utc)-datetime.datetime.fromisoformat(d['generado'].replace('Z','+00:00'))).total_seconds()/3600
  print(('✅' if h<30 else '⚠️'), '«Sin él»: %d jugadores, hace %d h'%(len(d['j']),h))
except SystemExit: pass
except Exception: print('· «Sin él» aún no publicado')"
# 8) v292: la página en un celular: portada y Lesiones con los mismos partidos del día
DIR="$(cd "$(dirname "$0")" && pwd)"; timeout 90 node "$DIR/revisar-pagina.cjs" 2>/dev/null || mal "revisión de la página en el navegador: no terminó"
# 8b) 2027-01-01: lo que más usa la gente (buscador, ficha, partido, Destacados, Líderes promedio/total, «Mi liga»).
# Si algo sale ⚠️ se repite una vez al minuto, para no avisar por un corte pasajero de ESPN.
SEC=$(timeout 150 node "$DIR/revisar-secciones.cjs" 2>/dev/null) || SEC="⚠️ revisión de secciones: no terminó"
if echo "$SEC" | grep -q '⚠️'; then sleep 60; SEC2=$(timeout 150 node "$DIR/revisar-secciones.cjs" 2>/dev/null) || SEC2="⚠️ revisión de secciones: no terminó"
  if echo "$SEC2" | grep -q '⚠️'; then SEC=$(echo "$SEC2" | sed 's/^⚠️ \(.*\)$/⚠️ \1 (se repitió al minuto)/'); else SEC="$SEC2"; fi; fi
echo "$SEC" | grep -v '^✅' ; N=$(echo "$SEC" | grep -c '^✅'); [ "$N" -gt 0 ] && echo "✅ secciones que usa la gente: $N de $(echo "$SEC" | grep -c .) funcionan ($(echo "$SEC" | grep '^✅' | sed 's/^✅ //; s/:.*//; s/ (.*//' | paste -sd, - | sed 's/,/, /g'))"
# 9) v292: estadísticas vacías (datos del sitio y máximos de la temporada)
curl -s -m 30 "https://raw.githubusercontent.com/$R/manzana-nba-datos/main/datos_nba.json" | python3 -c "
import sys,json,datetime
try:
  d=json.load(sys.stdin); j=[p for p in d.get('jugadores',[]) if (p.get('pj') or 0)>=5]
  vac=[p['nombre'] for p in j if any((p.get('stats') or {}).get(k,{}).get('valor') in (None,'','—') for k in ('PTS','REB','AST'))]
  ult=max((g.get('f','') for p in j for g in (p.get('juegos') or [])), default='')
  dias=(datetime.date.today()-datetime.date.fromisoformat(ult)).days if ult else 99
  if len(j)<300 or len(vac)>5 or dias>2: print('⚠️ estadísticas: %d jugadores, %d con datos vacíos%s, último partido %s'%(len(j),len(vac),(' ('+', '.join(vac[:4])+')') if vac else '',ult or 'sin dato'))
  else: print('✅ estadísticas sin vacíos: %d jugadores · último partido %s'%(len(j),ult))
except Exception as x: print('⚠️ estadísticas: no se pudieron leer', x)"
curl -s -m 20 "$M/api/maximos.json" | python3 -c "
import sys,json,datetime
try:
  d=json.load(sys.stdin); h=(datetime.datetime.now(datetime.timezone.utc)-datetime.datetime.fromisoformat(d['generado'].replace('Z','+00:00'))).total_seconds()/3600
  print(('✅' if h<30 and len(d.get('j',{}))>=300 else '⚠️'), 'máximos de la temporada: %d jugadores, hace %d h'%(len(d.get('j',{})),h))
except Exception as x: print('⚠️ máximos de la temporada: no responde')"

