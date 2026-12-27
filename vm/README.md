# Cambios hechos en la VM (bots que no viven en este repo)

La VM corre los bots de lesiones. Aquí queda copia de cada cambio y cómo volver atrás.
Nunca poner claves ni tokens en esta carpeta (el repo es público).

## Qué corre en la VM (visto el 2026-12-25)
- `nbabot.service` → `~/bot/main.py`: traduce los reportes de lesiones (Google Translate) y publica en el canal de Telegram.
- `nbabot_cmd.service` → `~/bot/bot_comandos.py`: comandos del bot.
- `manzana-despertador.service` → `~/bot/despertador.py`.
- `orqbot.service` → `~/bot/orquestador/orquestador_bot.py`: orquestador (Camilo no lo usa).
- cron: `actualizar_datos.sh` (9:00), `actualizar_lesiones.sh` (cada 10 min, arma lesiones.json), `vigilante.py` (cada 2 min).

## Cómo llega Lesiones a la web (visto el 2026-12-25)
- `~/bot/actualizar_lesiones.sh` (cron cada 10 min) corre `actualizar_lesiones.py`: lee la **vista pública del canal** (t.me/s/manzana_nba_reportinjury),
  rearma desde cero las últimas 72 h y sube `lesiones.json` al repo de datos (un solo commit, `--amend` + `--force`).
- Por eso **Borrar / Corregir del traductor se reflejan solos en la web** en la siguiente vuelta (≤10 min + caché de GitHub).
- La «parte» del cuerpo es lo que va entre paréntesis en el texto del canal (por eso «(director)» llegaba a la web).
- Corrección y borrado viven en `~/bot/main.py` (botones ✏️/🗑, `/corregir`, `/borrar`, borrado automático si la fuente borra en ≤60 min).

## 2026-12-25 · «back» se traducía «de vuelta» (debe ser «espalda»)
- Archivo: `~/bot/main.py`, función `corregir_traduccion`, una línea nueva marcada `# ARREGLO_PARTES v1`
  justo antes de `out.append(re.sub(r"\(informe de lesiones\)", "(parte médico)", l))`.
- Script usado: `parche_espalda2.py` (esta carpeta).
- Respaldo en la VM: `~/bot/main.py.antes-espalda-20261225-0404` y la carpeta completa en `~/respaldos/`.

### Volver atrás (si el bot falla)
```bash
cp -p ~/bot/main.py.antes-espalda-20261225-0404 ~/bot/main.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```

### Volver a poner el arreglo (si se restaura un main.py viejo)
Copiar `parche_espalda2.py` a la VM (botón «Subir archivo» del SSH en el navegador) y correr:
```bash
python3 ~/parche_espalda2.py ~/bot/main.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```

### Ver si el bot está bien
```bash
systemctl is-active nbabot; sudo journalctl -u nbabot -n 20 --no-pager -o cat | cut -c1-140
```

## 2026-12-25 · «head» se traducía «director» o «jefe» (debe ser «cabeza») — aplicado el 2026-12-25 15:07 (VM)
- Script: `parche_cabeza.py` (esta carpeta). Cambia la línea `# ARREGLO_PARTES v1` por la v2 (agrega «(director)/(jefe)» → «(cabeza)», mantiene lo de la v1).
- Probado en una copia: «Moody (director)» → «Moody (cabeza)»; «director técnico» sin paréntesis no se toca.
- Resultado en la VM: «OK: arreglo v2 puesto», línea 864, bot `active`. Respaldo: `~/bot/main.py.antes-cabeza-20261225-1507`.

### Aplicar (lo baja de este repo, hace respaldo y reinicia el bot)
```bash
curl -s https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-sitio/claude/eager-babbage-l0ozw9/vm/parche_cabeza.py -o ~/parche_cabeza.py && python3 ~/parche_cabeza.py ~/bot/main.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```

### Volver atrás
```bash
cp -p "$(ls -t ~/bot/main.py.antes-cabeza-* | head -1)" ~/bot/main.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```

## 2026-12-25 · /revisar en el bot de comandos — aplicado el 2026-12-25 15:44 (VM)
- `revisar.py` (va a `~/bot/revisar.py`) + `parche_revisar.py` (agrega el comando a `~/bot/bot_comandos.py`, marca `# REVISAR v1`).
- Solo responde al dueño en el chat privado (REVISAR_ID en `.env`, o ALERTA_CHAT de `.env.alertas`). A los demás no les contesta.
- Revisa: versión del sitio, ESPN, servicios nbabot y nbabot_cmd (despertador y orquestador apagados a propósito), lesiones (cron y atraso vs ESPN), datos del día, imágenes de ayer, disco.

### Aplicar
```bash
cd ~/bot && U=https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-sitio/claude/eager-babbage-l0ozw9/vm && curl -s $U/revisar.py -o revisar.py && curl -s $U/parche_revisar.py -o ~/parche_revisar.py && P=$(systemctl show -p ExecStart --value nbabot_cmd | grep -o '/[^ ;]*python[0-9.]*' | head -1) && ${P:-python3} revisar.py && python3 ~/parche_revisar.py ~/bot/bot_comandos.py && sudo systemctl restart nbabot_cmd && sleep 10 && systemctl is-active nbabot_cmd
```

### Volver atrás
```bash
cp -p "$(ls -t ~/bot/bot_comandos.py.antes-revisar-* | head -1)" ~/bot/bot_comandos.py && sudo systemctl restart nbabot_cmd && sleep 10 && systemctl is-active nbabot_cmd
```

## 2026-12-25 · Filtro de avisos raros, etapa 1 — aplicado el 2026-12-25 16:02 UTC (VM), respaldo `~/bot/main.py.antes-filtro-20261225-1602`
- `filtro_raros.py` (va a `~/bot/filtro_raros.py`): reglas sin IA. Marca parte rara entre paréntesis, palabras en inglés, emoji que no calza y traducción no disponible.
- `parche_filtro.py` cambia `~/bot/main.py` (marca `# FILTRO_RAROS v1`): la copia que llega al chat privado **suena** y dice el motivo cuando el reporte se ve raro.
  El canal no cambia. En reportes de varias partes avisa solo de la parte rara. Además agrega «(Achilles)» → «(tendón de Aquiles)» (`ARREGLO_PARTES v3`).
- Probado: 220 reportes reales (72 h) → 2 marcados, los dos errores reales. Simulación completa del traductor en `simulaciones/filtro-raros/sim.py`.
- Apagar sin desinstalar: `FILTRO_RAROS=0` en `~/bot/.env` y reiniciar nbabot.

### Aplicar
```bash
cd ~/bot && U=https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-sitio/claude/eager-babbage-l0ozw9/vm && curl -s "$U/filtro_raros.py?x=$(date +%s)" -o filtro_raros.py && curl -s "$U/parche_filtro.py?x=$(date +%s)" -o ~/parche_filtro.py && python3 ~/parche_filtro.py ~/bot/main.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```

### Volver atrás
```bash
cp -p "$(ls -t ~/bot/main.py.antes-filtro-* | head -1)" ~/bot/main.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```

## 2026-12-25 · /jugador con enlace a la ficha y /destacados con reintento — aplicado el 2026-12-25 16:07 UTC (VM), respaldo `~/bot/bot_comandos.py.antes-jugador-20261225-1607`
- `parche_jugador.py` cambia `~/bot/bot_comandos.py` (marcas `# JUGADOR_LINK v1` y `DESTACADOS_REINTENTO v1`).
- /jugador y /totales terminan con «📊 Ficha completa: manzanabasket.com/?j=ID» (al compartirlo, Telegram muestra la tarjeta del jugador).
- /destacados reintenta 2 veces (2 s y 4 s) si ESPN tarda o falla; si sigue caído, responde lo mismo que antes.

### Aplicar
```bash
cd ~/bot && curl -s "https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-sitio/claude/eager-babbage-l0ozw9/vm/parche_jugador.py?x=$(date +%s)" -o ~/parche_jugador.py && python3 ~/parche_jugador.py ~/bot/bot_comandos.py && sudo systemctl restart nbabot_cmd && sleep 10 && systemctl is-active nbabot_cmd
```

### Volver atrás
```bash
cp -p "$(ls -t ~/bot/bot_comandos.py.antes-jugador-* | head -1)" ~/bot/bot_comandos.py && sudo systemctl restart nbabot_cmd && sleep 10 && systemctl is-active nbabot_cmd
```

## Filtro de avisos raros v1.1 (2026-12-25): alineaciones
Los avisos de ALINEACIONES llevan el día entre paréntesis «(viernes)» y el filtro v1 los marcaba como «parte rara». La v1.1 no revisa la parte en alineaciones/titulares/quintetos y acepta días («(viernes)», «(hoy)») como paréntesis normal. Probado: 64 avisos de alineaciones reales → 0 marcados (antes 64); 216 reportes de lesiones → los mismos 2 errores reales (Achilles, de vuelta). Solo cambia `~/bot/filtro_raros.py` (main.py no se toca).

Poner (deja respaldo y vuelve atrás solo si algo falla):
```
cd ~/bot && B=filtro_raros.py.antes-v11-$(date +%Y%m%d-%H%M) && cp -p filtro_raros.py $B && curl -s "https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-sitio/claude/eager-babbage-l0ozw9/vm/filtro_raros.py?x=$(date +%s)" -o filtro_raros.py && grep -q _ALINEACION filtro_raros.py && python3 -m py_compile filtro_raros.py && python3 filtro_raros.py "✅ Alineación titular de los Spurs (viernes): Harper" && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot || { cp -p $B filtro_raros.py; sudo systemctl restart nbabot; echo "FALLÓ: dejé el filtro anterior"; }
```
Volver atrás:
```
cd ~/bot && cp -p "$(ls -t filtro_raros.py.antes-v11-* | head -1)" filtro_raros.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```

## 2026-12-26 · Filtro de avisos raros, etapa 2: retener hasta 15 min — aplicado el 2026-12-26 22:53 UTC (VM), respaldos `main.py.antes-retener-20261226-2253` y `filtro_raros.py.antes-v12-20261226-2253`
- `parche_retener.py` cambia `~/bot/main.py` (marca `# RETENER_RAROS v1`). Necesita la etapa 1 puesta.
- Un reporte **nuevo de un solo mensaje** que se ve raro no sale al canal al tiro: te llega al chat privado (suena) con
  «✅ Publicar ya» y «🗑 No publicar». Si no tocas nada, a los 15 min se traduce de nuevo y se publica solo (nunca se pierde).
  Si la fuente lo corrige mientras está retenido, sale la versión buena al tiro; si la fuente lo borra, no se publica.
- Reportes largos (varias partes) y ediciones de reportes ya publicados: igual que la etapa 1 (salen y te avisa).
- `filtro_raros.py` v1.2: ya no marca «(síntomas similares a los de una conmoción cerebral)» (única falsa alarma desde el 25-dic).
- Medido con lo publicado desde la etapa 1 (25-dic 16:02 → 26-dic 22:40): 102 reportes de jugador, 0 errores reales, 1 falsa alarma (arreglada en v1.2).
  Con la v1.2: 194 reportes de las últimas 72 h → 0 retenidos; los 220 del 25-dic → los mismos 2 errores reales (Achilles, de vuelta).
- Probado en una copia del traductor (`simulaciones/filtro-raros/sim_retener.py`, 11 casos): normal, retenido, revisión cada 3 min (no re-traduce),
  Publicar ya, No publicar, plazo cumplido, fuente corrige, fuente borra, reporte largo, edición, traducción caída (se re-traduce al publicar),
  botón 🗑 Borrar de siempre, RETENER_MIN=0. El parche no toca nada si el archivo no es el esperado.
- Si el bot se reinicia con un reporte retenido, la revisión periódica lo vuelve a encontrar (si está entre los últimos 15) y lo retiene de nuevo.
- Apagar sin desinstalar: `RETENER_MIN=0` en `~/bot/.env` y reiniciar nbabot (queda la etapa 1).

### Poner (respaldo de los dos archivos; si algo falla, deja todo como estaba)
```
cd ~/bot && T=$(date +%Y%m%d-%H%M) && cp -p main.py main.py.antes-retener-$T && cp -p filtro_raros.py filtro_raros.py.antes-v12-$T && U=https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-sitio/claude/eager-babbage-l0ozw9/vm && curl -s "$U/filtro_raros.py?x=$T" -o filtro_raros.py && curl -s "$U/parche_retener.py?x=$T" -o ~/parche_retener.py && grep -q "v1.2" filtro_raros.py && python3 -m py_compile filtro_raros.py && python3 ~/parche_retener.py main.py && sudo systemctl restart nbabot && sleep 15 && systemctl is-active nbabot && sudo journalctl -u nbabot -n 6 --no-pager -o cat | cut -c1-120 || { cp -p main.py.antes-retener-$T main.py; cp -p filtro_raros.py.antes-v12-$T filtro_raros.py; sudo systemctl restart nbabot; echo "FALLÓ: dejé todo como estaba"; }
```
Debe decir «OK: retención de avisos raros puesta (etapa 2)», `active` y las últimas líneas del bot («Bot conectado y escuchando…»).

### Volver atrás
```
cd ~/bot && cp -p "$(ls -t main.py.antes-retener-* | head -1)" main.py && cp -p "$(ls -t filtro_raros.py.antes-v12-* | head -1)" filtro_raros.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```


## 2026-12-27 · Quitar «(b2b)» del reporte de lesiones — aplicado el 2026-12-27 16:16 UTC (VM), respaldo `~/bot/main.py.antes-b2b-20261227-1616`
- «b2b» (back-to-back: el equipo jugó anoche) viene en el reporte en inglés y el traductor lo dejaba tal cual: «Aún no se ha enviado (b2b)».
- Script: `parche_b2b.py` (esta carpeta). Agrega una línea `# ARREGLO_B2B v1` antes del `out.append(... «(parte médico)» ...)` de `emoji_por_estado`: borra «(b2b)», «[b2b]» y «(B2B)»; en «(*Adelanto: … del equipo) [b2b])» deja «(*Adelanto: … del equipo)».
- Probado en la copia del traductor: los 5 casos quedan bien, la línea de Kings sin b2b no cambia, correrlo 2 veces dice «YA ESTABA», y `sim.py` y `sim_retener.py` dan lo mismo antes y después.

### Aplicar (lo baja de este repo, hace respaldo y reinicia el bot)
```bash
curl -s "https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-sitio/claude/eager-babbage-l0ozw9/vm/parche_b2b.py?x=$(date +%s)" -o ~/parche_b2b.py && python3 ~/parche_b2b.py ~/bot/main.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```
Debe decir «OK: arreglo puesto · respaldo: …» y al final `active`. Si dice «ALTO», no cambió nada.

### Volver atrás
```bash
cp -p "$(ls -t ~/bot/main.py.antes-b2b-* | head -1)" ~/bot/main.py && sudo systemctl restart nbabot && sleep 10 && systemctl is-active nbabot
```

## Despertador de las imágenes de partidos (2026-12-25) — `og_despertar.sh`
GitHub se salta los horarios del workflow «Imágenes de partidos para compartir» en días de mucho uso (Navidad: 4 corridas en 21 h en vez de ~60), así que el marcador final no salía. La VM le pide la corrida cada 20 min entre 12:00 y 06:00 de Chile. Si no falta ninguna imagen, la corrida termina en segundos sin hacer nada.
Probado contra un GitHub falso: clave buena → «OK: corrida pedida»; clave mala → «ERROR 401»; sin archivo → «ERROR: falta…»; GitHub caído → «ERROR: sin conexión»; 12:00 UTC → no pide nada. La clave nunca sale en pantalla ni en el registro.

1) Crear la clave (en el teléfono, github.com): foto de perfil → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token. Nombre `manzana-og`, vence en 1 año, Repository access: Only select repositories → `manzana-nba-sitio`, Permissions → Repository → Actions: Read and write. Generate y copiar.

2) Instalar (pide la clave sin mostrarla; deja respaldo del crontab):
```
cd ~/bot && curl -s "https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-sitio/claude/eager-babbage-l0ozw9/vm/og_despertar.sh?x=$(date +%s)" -o og_despertar.sh && chmod +x og_despertar.sh && grep -q OG_HORA og_despertar.sh && read -s -p "Pega la clave de GitHub y Enter: " T && echo && printf 'OG_TOKEN=%s\n' "$T" > .env.og && chmod 600 .env.og && unset T && OG_SIEMPRE=1 ./og_despertar.sh; tail -1 og_despertar.log && crontab -l > ~/crontab.antes-og-$(date +%Y%m%d-%H%M) && (crontab -l | grep -v og_despertar; echo '2,22,42 * * * * $HOME/bot/og_despertar.sh') | crontab - && crontab -l | grep og_despertar
```
Debe mostrar «OK: corrida pedida» y la línea de cron. Si dice ERROR, el cron igual queda puesto pero no hace daño: revisar la clave.

Ver cómo va: `tail -5 ~/bot/og_despertar.log`

Quitar:
```
(crontab -l | grep -v og_despertar) | crontab - && crontab -l | grep -c og_despertar
```

