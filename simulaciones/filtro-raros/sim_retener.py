import sys, os, asyncio, tempfile
VM, STUBS = sys.argv[1], sys.argv[2]
sys.path[:0] = [VM, STUBS]
os.chdir(tempfile.mkdtemp())
os.environ.update(API_ID='1', API_HASH='x', BOT_TOKEN='123:x', CORRECCION_AVISO='1')
import main as M, correccion
CANAL, DUENO, TRAD = [], [], [0]
nid = [5000]
async def _enviar(texto, con_botones, silencio=False):
    nid[0] += 1; CANAL.append((nid[0], texto)); return nid[0], True
async def _editar(msg_id, texto, por_bot, con_foto=False, con_botones=True):
    CANAL.append((msg_id, '(EDITADO) ' + texto))
async def _api(metodo, payload):
    if metodo == 'sendMessage': DUENO.append(payload)
    return {'ok': True}
async def _nada(*a, **k): return None
M._enviar, M._editar, M._api_bot, M._grupo_publicar, M._grupo_editar, M._alerta_x = _enviar, _editar, _api, _nada, _nada, _nada
M.crear_imagen = lambda *a: None
M.DUENO_ID = 777
M.RETENER_MIN = 0.02            # 1,2 s en vez de 15 min, para la prueba
class Msg:
    def __init__(s, i, t): s.id, s.message = i, t
class Ev:
    def __init__(s, ids): s.deleted_ids = ids
def trad_de(tabla):
    def t(x):
        TRAD[0] += 1
        for k, v in tabla.items():
            if k in x: return v
        return x
    return t
def boton(dato):
    return {'update_id': 1, 'callback_query': {'id': 'q1', 'from': {'id': 777}, 'data': dato, 'message': {'chat': {'id': 777}}}}
async def tocar(dato):
    await correccion.procesar_update(boton(dato), {}, _api, 777, M._listar_ultimos, M._aplicar_correccion, None, M._borrar_publicado)
def ver(nombre):
    print(f"== {nombre}: canal {len(CANAL)} · traducciones {TRAD[0]} · retenidos {len(M.RETENIDOS)}")
    for n, t in CANAL: print("   canal:", (t.split('\n\n', 1)[1] if '\n\n' in t else t).split('\n')[0][:90])
    for p in DUENO:
        botones = ' / '.join(b['text'] for b in (p.get('reply_markup') or {}).get('inline_keyboard', [[]])[0])
        print(f"   a ti: {'🔔' if not p.get('disable_notification') else '🔕'} {p['text'].split(chr(10)+chr(10))[0].replace(chr(10),' | ')[:120]}" + (f"  [{botones}]" if botones else ''))
    CANAL.clear(); DUENO.clear(); TRAD[0] = 0
async def correr():
    M.traducir = trad_de({'Doncic': '🚫 Luka Doncic (tobillo) - BAJA para el viernes'})
    await M.procesar(Msg(101, 'Luka Doncic (ankle) - OUT Friday')); ver('1 normal: sale al tiro')

    M.traducir = trad_de({'Green': '🚫 Jalen Green (correa) - BAJA para el viernes'})
    await M.procesar(Msg(102, 'Jalen Green (hamstring strain) - OUT Friday')); ver('2a raro: queda retenido')
    await M._seguro(Msg(102, 'Jalen Green (hamstring strain) - OUT Friday')); ver('2b la revisión cada 3 min lo vuelve a ver: no traduce ni avisa de nuevo')
    await tocar('p:102'); ver('2c tocas «Publicar ya»')
    await tocar('p:102'); ver('2d tocas otra vez')
    await M._seguro(Msg(102, 'Jalen Green (hamstring strain) - OUT Friday')); ver('2e revisión después: nada')

    M.traducir = trad_de({'Brown': '❓ Jaylen Brown (rodilla) - Questionable para el viernes'})
    await M.procesar(Msg(103, 'Jaylen Brown (knee) - Questionable Friday')); ver('3a raro: retenido')
    await tocar('q:103'); ver('3b tocas «No publicar»')
    await M._seguro(Msg(103, 'Jaylen Brown (knee) - Questionable Friday')); ver('3c revisión después: nada')

    M.traducir = trad_de({'Zubac': '🚫 Ivica Zubac (ternero raro) - BAJA para el sábado'})
    await M.procesar(Msg(104, 'Ivica Zubac (calf) - OUT Saturday')); ver('4a raro: retenido')
    await asyncio.sleep(1.6); ver('4b no tocas nada: a los «15 min» se publica solo')

    M.traducir = trad_de({'Tatum (wrist)': '🚫 Jayson Tatum (muñeca) - BAJA para el sábado', 'Tatum': '🚫 Jayson Tatum (correa) - BAJA para el sábado'})
    await M.procesar(Msg(105, 'Jayson Tatum (strap) - OUT Saturday')); ver('5a raro: retenido')
    await M._seguro(Msg(105, 'Jayson Tatum (wrist) - OUT Saturday')); ver('5b la fuente lo corrige: sale la versión buena al tiro')
    await asyncio.sleep(1.6); ver('5c pasa el plazo: no se repite')

    M.traducir = trad_de({'Kuminga': '🚫 Jonathan Kuminga (correa) - BAJA'})
    await M.procesar(Msg(106, 'Jonathan Kuminga (strap) - OUT')); ver('6a raro: retenido')
    await M.handler_borrado(Ev([106])); await asyncio.sleep(1.6); ver('6b la fuente lo borra: no se publica')

    largo = "\n".join([f"🚫 Jugador Numero{i} (rodilla) - BAJA para el viernes con un texto largo de relleno para ocupar espacio en el mensaje" for i in range(30)]) + "\n🚫 Ben Simmons (vuelta baja) - BAJA para el viernes\n" + "\n".join([f"🟡 Otro Jugador{i} (tobillo) - PROBABLE para el viernes con texto de relleno adicional para el largo" for i in range(20)])
    M.traducir = trad_de({'Nets': largo})
    await M.procesar(Msg(107, 'Nets injury report')); ver('7 reporte largo con 1 parte rara: sale al tiro (como etapa 1)')

    M.traducir = trad_de({'Morant': '🚫 Ja Morant (tobillo) - BAJA'})
    await M.procesar(Msg(108, 'Ja Morant (ankle) - OUT')); CANAL.clear(); DUENO.clear(); TRAD[0] = 0
    M.traducir = trad_de({'Morant': '🚫 Ja Morant (correa) - BAJA para el sábado'})
    await M.procesar(Msg(108, 'Ja Morant (ankle) - OUT Saturday')); ver('8 edición de uno ya publicado que queda rara: se edita (como etapa 1)')

    M.traducir = lambda x: (TRAD.__setitem__(0, TRAD[0] + 1), None)[1]
    await M.procesar(Msg(109, 'Zion Williamson (illness) - doubtful')); ver('9a traducción caída: retenido')
    M.traducir = trad_de({'Zion': '❓ Zion Williamson (enfermedad) - DUDOSO'})
    await tocar('p:109'); ver('9b «Publicar ya»: se traduce de nuevo y sale en español')

    await tocar('d:5001'); ver('10 el botón 🗑 Borrar de siempre sigue funcionando')
    M.RETENER_MIN = 0
    M.traducir = trad_de({'Green': '🚫 Jalen Green (correa) - BAJA para el lunes'})
    await M.procesar(Msg(110, 'Jalen Green (strap) - OUT Monday')); ver('11 RETENER_MIN=0 (apagado): sale al tiro como etapa 1')
asyncio.run(correr())
