import json, sys, importlib.util
def carga(ruta):
    sp = importlib.util.spec_from_file_location('f', ruta); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
v1, v11 = carga(sys.argv[2]), carga(sys.argv[3])
d = json.load(open(sys.argv[1])); n = a = b = 0
for i in d['items']:
    if i['tipo'] != 'quinteto': continue
    for l in (f"🏀 ALINEACIONES NBA 🏀\n\n✅ 5️⃣ Alineación titular de los {i['equipo']} ({i['dia']}): " + ' · '.join(i['jugadores']) + "\n\n🍯 Vía @manzanaNBA",
              f"🏀 ALINEACIONES NBA 🏀\n\n5️⃣ {i['equipo']} listaron a los titulares ({i['dia']}): " + ' · '.join(i['jugadores']) + "\n\n🍯 Vía @manzanaNBA"):
        n += 1; a += bool(v1.motivos(l)); b += bool(v11.motivos(l))
print(f"Avisos de alineaciones probados: {n} · marcados RARO antes: {a} · ahora: {b}")
