import sys, os, asyncio, tempfile
VM, STUBS = sys.argv[1], sys.argv[2]
sys.path[:0] = [VM, STUBS]
os.chdir(tempfile.mkdtemp())                      # BASE = cwd: estado y memoria en una carpeta vacía
os.environ.update(API_ID='1', API_HASH='x', BOT_TOKEN='123:x', CORRECCION_AVISO='1')
import main as M
CANAL, DUENO = [], []
nid = [5000]
async def _enviar(texto, con_botones, silencio=False):
    nid[0] += 1; CANAL.append((nid[0], texto)); return nid[0], True
async def _api(metodo, payload):
    DUENO.append(payload); return {'ok': True}
async def _nada(*a, **k): return None
M._enviar, M._api_bot, M._grupo_publicar, M._grupo_editar, M._alerta_x = _enviar, _api, _nada, _nada, _nada
M.crear_imagen = lambda *a: None
M.DUENO_ID = 777
CASOS = [
  ("normal", "Luka Doncic (ankle) - OUT Friday", "🚫 Luka Doncic (tobillo) - BAJA para el viernes"),
  ("Achilles (lo arregla solo)", "Karlo Matkovic (Achilles) - OUT Wednesday", "🚫 Karlo Matkovic (Achilles) - BAJA el miércoles."),
  ("parte rara nueva", "Jalen Green (hamstring strain) - OUT", "🚫 Jalen Green (correa) - BAJA para el viernes"),
  ("inglés sin traducir", "Jaylen Brown (knee) - Questionable", "❓ Jaylen Brown (rodilla) - Questionable para el viernes"),
  ("traducción caída", "Zion Williamson (illness) - doubtful", None),
  ("reporte largo, 1 línea rara", "Nets injury report", "\n".join([f"🚫 Jugador Numero{i} (rodilla) - BAJA para el viernes con un texto largo de relleno para ocupar espacio en el mensaje" for i in range(30)]) + "\n🚫 Ben Simmons (vuelta baja) - BAJA para el viernes\n" + "\n".join([f"🟡 Otro Jugador{i} (tobillo) - PROBABLE para el viernes con texto de relleno adicional para el largo" for i in range(20)])),
]
class Msg:
    def __init__(s, i, t): s.id, s.message = i, t
async def correr():
    for i, (nombre, orig, trad) in enumerate(CASOS):
        CANAL.clear(); DUENO.clear()
        M.traducir = lambda t, trad=trad: trad
        await M.procesar(Msg(100 + i, orig))
        print(f"== {nombre}: canal {len(CANAL)} mensaje(s)")
        for n, t in CANAL:
            print("   canal:", t.split("\n\n", 1)[1].split("\n")[0][:80] if "\n\n" in t else t[:80])
        for p in DUENO:
            cab = p['text'].split("\n\n")[0].replace("\n", " | ")
            print(f"   a ti: {'🔔 SUENA' if not p['disable_notification'] else '🔕 en silencio'} · {cab[:110]}")
        if not DUENO: print("   a ti: (nada)")
asyncio.run(correr())
