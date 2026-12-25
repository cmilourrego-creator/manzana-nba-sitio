# Bot de comandos (VM, servicio nbabot_cmd → ~/bot/bot_comandos.py). 2026-12-25.
#  1) /jugador y /totales terminan con el enlace a la ficha del jugador (manzanabasket.com/?j=ID): al compartirlo sale su tarjeta.
#  2) /destacados reintenta cuando ESPN tarda o falla un momento (antes respondía «No pude consultar…» al primer tropiezo).
# Uso en la VM: python3 parche_jugador.py ~/bot/bot_comandos.py   (hace respaldo, revisa el archivo y no repite si ya está)
import sys, shutil, py_compile, datetime
f = sys.argv[1]
src = open(f, encoding='utf-8').read()
CAMBIOS = [
    ('    return formatear_jugador(nombre, equipo, prom, ult)\n',
     '    return formatear_jugador(nombre, equipo, prom, ult).replace(f"📊 Más datos: {WEB}", f"📊 Ficha completa: {WEB}/?j={pid}")   # JUGADOR_LINK v1\n'),
    ('    return formatear_totales(nombre, equipo, t, gp_res)\n',
     '    return formatear_totales(nombre, equipo, t, gp_res).replace(f"📊 Más datos: {WEB}", f"📊 Ficha completa: {WEB}/?j={pid}")   # JUGADOR_LINK v1\n'),
    ('def respuesta_destacados(ymd=None, top=TOP_DESTACADOS):\n',
     'def _get_json_reintento(url, params=None, ttl=60, intentos=3):\n'
     '    """Como _get_json, pero si ESPN tarda o falla un momento, espera y prueba de nuevo (2 s y 4 s).   # DESTACADOS_REINTENTO v1"""\n'
     '    for i in range(intentos):\n'
     '        try:\n'
     '            return _get_json(url, params, ttl=ttl)\n'
     '        except Exception as err:\n'
     '            if i == intentos - 1:\n'
     '                raise\n'
     '            _log("ESPN falló, reintento:", type(err).__name__, str(err)[:80])\n'
     '            time.sleep(2 * (i + 1))\n\n\n'
     'def respuesta_destacados(ymd=None, top=TOP_DESTACADOS):\n'),
    ('        sb = _get_json(URL_ESPN, {"dates": ymd}, ttl=300)\n',
     '        sb = _get_json_reintento(URL_ESPN, {"dates": ymd}, ttl=300)\n'),
    ('            sums = list(ex.map(lambda e: _get_json(URL_RESUMEN, {"event": e["id"]}, ttl=600), evs))\n',
     '            sums = list(ex.map(lambda e: _get_json_reintento(URL_RESUMEN, {"event": e["id"]}, ttl=600), evs))\n'),
]
if 'JUGADOR_LINK v1' in src:
    print('YA ESTABA: el cambio ya está puesto, no hice nada'); sys.exit(0)
faltan = [a.strip()[:60] for a, _ in CAMBIOS if src.count(a) != 1]
if faltan:
    print('ALTO: el archivo no es como esperaba, no hice nada:', faltan); sys.exit(1)
nuevo = src
for a, b in CAMBIOS:
    nuevo = nuevo.replace(a, b)
resp = f + '.antes-jugador-' + datetime.datetime.now().strftime('%Y%m%d-%H%M')
shutil.copy2(f, resp)
open(f, 'w', encoding='utf-8').write(nuevo)
try:
    py_compile.compile(f, doraise=True)
    print('OK: enlace de /jugador y reintento de /destacados puestos · respaldo:', resp)
except Exception as e:
    shutil.copy2(resp, f)
    print('ERROR al revisar el archivo, dejé el original de vuelta:', e); sys.exit(1)
