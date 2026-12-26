# Filtro de avisos raros, etapa 2 (VM, servicio nbabot → ~/bot/main.py). 2026-12-26.
# Un reporte NUEVO de un solo mensaje que se ve raro NO sale al canal al tiro: queda retenido hasta 15 min y te llega al
# chat privado con el bot (suena) con dos botones: «✅ Publicar ya» y «🗑 No publicar». Si no tocas nada, a los 15 min se
# traduce de nuevo y se publica solo (nunca se pierde un reporte). Si la fuente lo edita o lo borra mientras está retenido,
# se usa la versión nueva o no se publica. Reportes largos (varias partes) y ediciones siguen como en la etapa 1.
# Necesita la etapa 1 puesta (FILTRO_RAROS v1). Apagar sin desinstalar: RETENER_MIN=0 en ~/bot/.env y reiniciar nbabot.
# Uso en la VM: python3 parche_retener.py ~/bot/main.py   (hace respaldo, revisa el archivo y no repite si ya está)
import sys, os, shutil, py_compile, datetime
f = sys.argv[1]
src = open(f, encoding='utf-8').read()

CAMBIOS = [
    # 1) ajustes y memoria de los retenidos
    ("FILTRO_RAROS = os.environ.get('FILTRO_RAROS', '1') != '0'\n",
     "FILTRO_RAROS = os.environ.get('FILTRO_RAROS', '1') != '0'\n"
     "RETENER_MIN = int(os.environ.get('RETENER_MIN', '15') or 0)   # RETENER_RAROS v1: minutos que espera un reporte raro (0 = apagado)\n"
     "RETENIDOS = {}   # id del reporte en la fuente -> {'msg', 'h', 't' (tarea del plazo)}\n"),
    # 2) firma: procesar(msg, forzar=True) publica sin retener
    ("async def procesar(msg):\n", "async def procesar(msg, forzar=False):\n"),
    # 3) si ya está retenido y no cambió, no se vuelve a traducir (la revisión cada 3 min lo vuelve a ver)
    ("        if previo and previo.get('h') in (h, h_orig):\n            return\n",
     "        if previo and previo.get('h') in (h, h_orig):\n            return\n"
     "        ret = RETENIDOS.get(str(msg.id))           # RETENER_RAROS v1\n"
     "        if ret and not forzar:\n"
     "            if ret['h'] == h:\n                return                              # sigue retenido: sale al cumplirse el plazo\n"
     "            ret['msg'], ret['h'] = msg, h           # la fuente lo editó mientras estaba retenido: se revisa de nuevo\n"),
    # 4) al publicar un retenido no se toma como «repetido por la fuente»
    ("        if not es_edicion and DUP_MIN > 0:\n", "        if not es_edicion and DUP_MIN > 0 and not forzar:\n"),
    # 5) el resumen diario se alimenta una sola vez
    ("        if RESUMEN_ACTIVO and tipo == 'lesiones':\n", "        if RESUMEN_ACTIVO and tipo == 'lesiones' and not forzar:\n"),
    # 6) retener antes de publicar uno nuevo
    ("        # Si no, se publica uno nuevo (con aviso de actualización si es una edición).\n        mensajes = _armar_mensajes(cuerpo, aviso, es_edicion, tipo)\n",
     "        # Si no, se publica uno nuevo (con aviso de actualización si es una edición).\n        mensajes = _armar_mensajes(cuerpo, aviso, es_edicion, tipo)\n"
     "        if not forzar and not es_edicion and len(mensajes) == 1 and await _retener_si_raro(msg, h, mensajes[0]):\n"
     "            return\n"
     "        ret = RETENIDOS.pop(str(msg.id), None)     # se publica: si estaba retenido, se suelta\n"
     "        if ret and not forzar:\n            ret['t'].cancel()\n"),
    # 7) si la fuente lo borra mientras está retenido, no se publica
    ("    for origen_id in (event.deleted_ids or []):\n",
     "    for origen_id in (event.deleted_ids or []):\n"
     "        r_ = RETENIDOS.pop(str(origen_id), None)   # RETENER_RAROS v1\n"
     "        if r_:\n            r_['t'].cancel()\n            print('🗑 La fuente borró un reporte retenido: no se publica.', flush=True)\n            continue\n"),
    # 8) funciones nuevas, antes de procesar()
    ("async def procesar(msg, forzar=False):\n",
     '''async def _retener_si_raro(msg, h, mensaje):
    """RETENER_RAROS v1: True si el reporte quedó retenido (no se publica ahora)."""
    global DUENO_ID
    if RETENER_MIN <= 0 or not (CORRECCION_ACTIVA and CORRECCION_AVISO and USAR_BOT):
        return False
    raro = _motivos_raros(mensaje)
    if not raro:
        return False
    clave = str(msg.id)
    if clave in RETENIDOS:                      # editado y sigue raro: se guarda la versión nueva, sin volver a avisar
        RETENIDOS[clave].update(msg=msg, h=h)
        return True
    try:
        if DUENO_ID is None:
            DUENO_ID = await _dueno_id()
        await _api_bot('sendMessage', {'chat_id': DUENO_ID, 'disable_web_page_preview': True,
            'text': f'⏸ Reporte RETENIDO (aún no sale al canal)\\nMotivo: ' + '; '.join(raro) + f'\\nSi no tocas nada, se publica solo en {RETENER_MIN} min.\\n\\n' + mensaje,
            'reply_markup': {'inline_keyboard': [[{'text': '✅ Publicar ya', 'callback_data': f'p:{clave}'},
                                                  {'text': '🗑 No publicar', 'callback_data': f'q:{clave}'}]]}})
    except Exception as e:
        print(f'⚠️ No se pudo avisar del retenido ({_sin_token(e)[:80]}): se publica al tiro', flush=True)
        return False
    RETENIDOS[clave] = {'msg': msg, 'h': h, 't': asyncio.create_task(_plazo_retenido(clave))}
    print(f'⏸ Reporte raro retenido {RETENER_MIN} min: ' + '; '.join(raro), flush=True)
    return True

async def _soltar_retenido(ret):
    try:
        await procesar(ret['msg'], forzar=True)
    except Exception as e:
        print(f'❌ No se pudo publicar el retenido ({_sin_token(e)[:80]}); queda para la revisión periódica', flush=True)

async def _plazo_retenido(clave):
    await asyncio.sleep(RETENER_MIN * 60)
    ret = RETENIDOS.pop(clave, None)
    if ret:
        print('⏱ Plazo cumplido: se publica el reporte retenido.', flush=True)
        await _soltar_retenido(ret)

_procesar_update_orig = correccion.procesar_update
async def _procesar_update_retenidos(u, est, api, dueno_id, *a, **k):
    """Botones «✅ Publicar ya» (p:) y «🗑 No publicar» (q:); lo demás va igual que siempre a correccion.py."""
    cb = u.get('callback_query') or {}
    m = re.match(r'^([pq]):(\\d+)$', cb.get('data') or '')
    if not m:
        return await _procesar_update_orig(u, est, api, dueno_id, *a, **k)
    if cb['from']['id'] != dueno_id:
        return
    await api('answerCallbackQuery', {'callback_query_id': cb['id']})
    chat = cb['message']['chat']['id']
    ret = RETENIDOS.pop(m.group(2), None)
    if ret is None:
        await api('sendMessage', {'chat_id': chat, 'text': 'Ese reporte ya no está retenido (ya salió o lo descartaste).'})
        return
    ret['t'].cancel()
    if m.group(1) == 'p':
        await _soltar_retenido(ret)
        await api('sendMessage', {'chat_id': chat, 'text': '✅ Publicado. Si quieres arreglarlo, usa ✏️ Corregir en la copia que te llegó.'})
    else:
        async with LOCK:
            ESTADO[m.group(2)] = _estado(ret['h'], [], False)
            _guardar_estado()
        print('🗑 Reporte retenido descartado por el dueño.', flush=True)
        await api('sendMessage', {'chat_id': chat, 'text': '🗑 Listo, ese reporte no se publicó. Si la fuente lo corrige, saldrá la versión nueva.'})
correccion.procesar_update = _procesar_update_retenidos

async def procesar(msg, forzar=False):
'''),
]
if 'RETENER_RAROS v1' in src:
    print('YA ESTABA: la retención ya está puesta, no hice nada'); sys.exit(0)
if 'FILTRO_RAROS v1' not in src:
    print('ALTO: primero tiene que estar la etapa 1 (FILTRO_RAROS v1), no hice nada'); sys.exit(1)
nuevo = src
for a, b in CAMBIOS:
    if nuevo.count(a) != 1:
        print('ALTO: el archivo no es como esperaba, no hice nada:', a.strip()[:70]); sys.exit(1)
    nuevo = nuevo.replace(a, b)
resp = f + '.antes-retener-' + datetime.datetime.now().strftime('%Y%m%d-%H%M')
shutil.copy2(f, resp)
open(f, 'w', encoding='utf-8').write(nuevo)
try:
    py_compile.compile(f, doraise=True)
    print('OK: retención de avisos raros puesta (etapa 2) · respaldo:', resp)
except Exception as e:
    shutil.copy2(resp, f)
    print('ERROR al revisar el archivo, dejé el original de vuelta:', e); sys.exit(1)
