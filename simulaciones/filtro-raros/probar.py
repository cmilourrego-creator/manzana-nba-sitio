import json, sys, collections
sys.path.insert(0, '.')
from filtro_raros import motivos
d = json.load(open(sys.argv[1]))
EMO = {'baja': '🚫', 'dudoso': '❓', 'cuestionable': '❓', 'probable': '🟡', 'gtd': '❓'}
n = r = 0; ej = collections.OrderedDict()
for i in d['items']:
    if i['tipo'] not in ('jugador', 'aviso'):
        continue
    j, p, det = i.get('jugador', ''), i.get('parte', ''), i.get('detalle', '') or ''
    if i['tipo'] == 'jugador':
        e = '✅' if 'DISPONIBLE' in det.upper() else EMO.get(i.get('estado'), '')
        l = f"{e} {j}" + (f" ({p})" if p else "") + f" - {det}"
    else:
        l = det if det.startswith(j.split(' ')[-1]) or j.isupper() else f"{j}" + (f" ({p})" if p else "") + f" {det}"
    n += 1; m = motivos(l)
    if m:
        r += 1; ej[l[:110]] = m
print(f"Reportes de las últimas 72 h: {n} · se retendrían: {r} ({100*r/max(n,1):.1f}%)")
for l, m in ej.items():
    print("  ⚠️", l, "->", "; ".join(m))
