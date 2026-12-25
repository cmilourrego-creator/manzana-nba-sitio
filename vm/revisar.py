"""Manzana NBA · /revisar: revisión rápida del sitio, ESPN, bots de la VM y datos. Solo responde al dueño, en privado.
Va al lado de bot_comandos.py (~/bot/revisar.py). No necesita claves: solo lee páginas públicas y el estado de la VM.
Dueño: REVISAR_ID en .env, o si no, ALERTA_CHAT de .env.alertas (el mismo chat que recibe los avisos de lesiones).
Probar en la VM sin Telegram:  python3 revisar.py
"""
import os, re, json, time, shutil, subprocess, concurrent.futures
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import requests

AQUI = os.path.dirname(os.path.abspath(__file__))
WEB = "https://manzanabasket.com"
PRUEBA = "https://manzana-nba-sitio.vercel.app"
RAW = "https://raw.githubusercontent.com/cmilourrego-creator"
ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba"
ET, CHILE = ZoneInfo("America/New_York"), ZoneInfo("America/Santiago")
SERVICIOS = [("nbabot", "traductor"), ("nbabot_cmd", "comandos")]   # despertador y orquestador: apagados a propósito (gastaban créditos)
UA = {"User-Agent": "Mozilla/5.0 (ManzanaNBA revisar)"}
_ULTIMO = [0.0, ""]


def dueno_id():
    v = os.environ.get("REVISAR_ID", "").strip()
    if not v:
        try:
            for l in open(os.path.join(AQUI, ".env.alertas"), encoding="utf-8"):
                if l.strip().startswith("ALERTA_CHAT="):
                    v = l.split("=", 1)[1].strip()
        except OSError:
            pass
    return int(v) if v.lstrip("-").isdigit() else None


def es_dueno(uid):
    d = dueno_id()
    return d is not None and uid == d


def _get(url, **kw):
    r = requests.get(url, headers=UA, timeout=12, **kw)
    r.raise_for_status()
    return r


def _ahora():
    return datetime.now(timezone.utc)


def _iso(x):
    return datetime.fromisoformat(str(x).replace("Z", "+00:00"))


def _hace(m):
    m = int(m)
    return f"{m} min" if m < 90 else (f"{m // 60} h" if m < 2880 else f"{m // 1440} días")


def r_sitio():
    v = lambda u: (re.search(r'app-ver">(v\d+)', _get(u, params={"x": int(time.time())}).text) or [None, None])[1]
    of = v(WEB)
    main = (re.search(r"VERSION = '(v\d+)'", _get(f"{RAW}/manzana-nba-sitio/main/sw.js", params={"x": int(time.time())}).text) or [None, None])[1]
    try:
        pr = v(PRUEBA)
    except Exception:
        pr = None
    ok = of and of == main
    extra = "" if not pr or pr == of else f" · prueba {pr} (sin publicar)"
    return ("✅" if ok else "⚠️"), (f"Sitio {of}{extra}" if ok else f"Sitio: en línea {of or 'SIN RESPUESTA'}, debería ser {main or '?'}")


def r_espn():
    d = _get(f"{ESPN}/scoreboard", params={"dates": datetime.now(ET).strftime("%Y%m%d")}).json()
    st = [e["status"]["type"]["state"] for e in d.get("events", [])]
    if not st:
        return "✅", "ESPN responde · hoy no hay partidos"
    partes = [f"{st.count('in')} en vivo" if st.count("in") else "", f"{st.count('post')} finales" if st.count("post") else "",
              f"{st.count('pre')} por jugar" if st.count("pre") else ""]
    return "✅", f"ESPN: {len(st)} partidos hoy (" + ", ".join(p for p in partes if p) + ")"


def r_bots(correr=subprocess.run):
    caidos, vivos = [], []
    for srv, nombre in SERVICIOS:
        try:
            out = correr(["systemctl", "is-active", srv], capture_output=True, text=True, timeout=5).stdout.strip()
        except Exception:
            out = "?"
        (vivos if out == "active" else caidos).append(nombre if out == "active" else f"{nombre} ({out or '?'})")
    return ("✅", "Bots activos: " + ", ".join(vivos)) if not caidos else ("⚠️", "Bots caídos: " + ", ".join(caidos))


def r_lesiones():
    ahora = _ahora()
    g = _iso(_get(f"{RAW}/manzana-nba-datos/main/lesiones.json", params={"x": int(time.time())}).json()["generado"])
    m = (ahora - g).total_seconds() / 60
    loc = os.path.join(AQUI, "lesiones.json")              # se reescribe en cada vuelta buena del cron (cada 10 min)
    vuelta = (time.time() - os.path.getmtime(loc)) / 60 if os.path.exists(loc) else None
    if vuelta is not None and vuelta > 25:
        ult = ""
        try:
            ult = open(os.path.join(AQUI, "lesiones.log"), encoding="utf-8", errors="ignore").read().strip().splitlines()[-1][:90]
        except Exception:
            pass
        return "⚠️", f"Lesiones: el cron no corre bien hace {_hace(vuelta)}" + (f" · log: {ult}" if ult else "")
    try:
        inj = _get(f"{ESPN}/injuries").json()
        e = max(_iso(i["date"] if len(i["date"]) > 17 else i["date"].replace("Z", ":00Z")) for t in inj["injuries"] for i in t["injuries"] if i.get("date"))
        atraso = (e - g).total_seconds() / 60
    except Exception:
        atraso = 0
    txt = f"Lesiones: último cambio hace {_hace(m)}" + (f" · vuelta hace {_hace(vuelta)}" if vuelta is not None else "")
    if m >= 360 and atraso >= 90:
        return "⚠️", txt + f" · ESPN tiene reportes más nuevos (revisa el traductor)"
    return "✅", txt + (" · noche tranquila" if m >= 360 else "")


def r_datos():
    a = _iso(_get(f"{RAW}/manzana-nba-datos/main/datos_nba.json", params={"x": int(time.time())}).json()["actualizado"])
    h = (_ahora() - a).total_seconds() / 3600
    return ("✅" if h < 26 else "⚠️"), f"Datos del día: {a.astimezone(CHILE):%d-%m %H:%M}" + ("" if h < 26 else " (no corrió hoy el de las 9:00)")


def r_imagenes():
    ayer = (datetime.now(ET) - timedelta(days=1)).strftime("%Y%m%d")
    ids = [e["id"] for e in _get(f"{ESPN}/scoreboard", params={"dates": ayer}).json().get("events", []) if e["status"]["type"].get("completed")]
    if not ids:
        return "✅", "Imágenes de partidos: ayer no hubo partidos"
    hay = _get(f"{WEB}/api/og/estado", params={"ids": ",".join(ids)}).json().get("hay", {})
    f = sum(1 for v in hay.values() if v == "final")
    return ("✅" if f == len(ids) else "⚠️"), f"Imágenes de ayer: {f} de {len(ids)}"


def r_disco():
    u = shutil.disk_usage(os.path.expanduser("~"))
    p = round(100 * u.used / u.total)
    return ("✅" if p < 50 else "⚠️"), f"Disco de la VM: {p}% usado" + ("" if p < 50 else " (pasó el 50%: revisar qué limpiar)")


REVISIONES = [r_sitio, r_espn, r_bots, r_lesiones, r_datos, r_imagenes, r_disco]


def informe(revisiones=None):
    """Texto listo para Telegram. Cada revisión corre en paralelo; si una falla, sale ⚠️ con el motivo y las demás siguen."""
    if time.time() - _ULTIMO[0] < 30 and revisiones is None:       # dos toques seguidos: misma respuesta
        return _ULTIMO[1]
    revs = revisiones or REVISIONES
    nombres = {r_sitio: "Sitio", r_espn: "ESPN", r_bots: "Bots", r_lesiones: "Lesiones", r_datos: "Datos del día",
               r_imagenes: "Imágenes de partidos", r_disco: "Disco"}

    def uno(fn):
        try:
            return fn()
        except Exception as e:
            return "⚠️", f"{nombres.get(fn, fn.__name__)}: no responde ({type(e).__name__})"
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(revs)) as ex:
        res = list(ex.map(uno, revs))
    malos = sum(1 for s, _ in res if s != "✅")
    cab = f"🔎 Revisión · {datetime.now(CHILE):%d-%m %H:%M}"
    pie = "Todo bien 🍎" if not malos else f"{malos} cosa{'s' if malos > 1 else ''} para mirar"
    txt = "\n".join([cab, ""] + [f"{s} {t}" for s, t in res] + ["", pie])
    if revisiones is None:
        _ULTIMO[:] = [time.time(), txt]
    return txt


if __name__ == "__main__":
    print(informe())
    print("\n(dueño para /revisar:", "configurado)" if dueno_id() else "FALTA: agrega REVISAR_ID=tu número de Telegram en ~/bot/.env)")
