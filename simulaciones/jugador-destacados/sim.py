import sys, os, time, requests
sys.path[:0] = [sys.argv[1]]
import bot_comandos as B
print("== /jugador luka"); print(B.resolver_jugador("luka")[0]); print()
print("== /totales jokic"); print(B.resolver_jugador("jokic", B.respuesta_totales_id, "totales")[0]); print()
# /destacados con ESPN fallando: las 2 primeras consultas de resumen tiran error de tiempo
real = requests.get; fallas = {"n": 0}
def falla(url, *a, **k):
    if "summary" in url and fallas["n"] < 2:
        fallas["n"] += 1; raise requests.exceptions.ReadTimeout("simulado: ESPN tardó")
    return real(url, *a, **k)
requests.get = falla
ymd = sys.argv[2]
t = time.time(); txt, pid = B.respuesta_destacados(ymd)
print(f"== /destacados {ymd} con 2 tropiezos de ESPN ({time.time()-t:.1f} s, foto id {pid})"); print(txt[:420]); print()
# ESPN caído del todo
B._CACHE.clear(); B._CACHE_TXT.clear()
requests.get = lambda *a, **k: (_ for _ in ()).throw(requests.exceptions.ConnectionError("simulado: ESPN caído"))
t = time.time(); txt, pid = B.respuesta_destacados(ymd)
print(f"== /destacados con ESPN caído del todo ({time.time()-t:.1f} s)"); print(txt)
