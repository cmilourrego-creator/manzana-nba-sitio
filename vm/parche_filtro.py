# Filtro de avisos raros, etapa 1 (VM, servicio nbabot → ~/bot/main.py). 2026-12-25.
# Si un reporte publicado se ve raro (parte rara entre paréntesis, palabras en inglés, emoji que no calza, traducción no disponible),
# la copia que te llega al chat privado con el bot SUENA y dice el motivo. El canal no cambia: el reporte sale igual que siempre.
# También agrega «(Achilles)» → «(tendón de Aquiles)» al arreglo de partes (ARREGLO_PARTES v3).
# Necesita ~/bot/filtro_raros.py al lado. Apagar sin desinstalar: FILTRO_RAROS=0 en ~/bot/.env y reiniciar nbabot.
# Uso en la VM: python3 parche_filtro.py ~/bot/main.py   (hace respaldo, revisa el archivo y no repite si ya está)
import sys, os, shutil, py_compile, datetime
f = sys.argv[1]
src = open(f, encoding='utf-8').read()

CAMBIOS = [
    ('import correccion\n',
     'import correccion\ntry:                                   # FILTRO_RAROS v1\n    import filtro_raros\nexcept Exception:\n    filtro_raros = None\n'),
    ('DUENO_ID = None\n\nasync def _avisar_dueno(canal_id, texto):\n',
     'DUENO_ID = None\nFILTRO_RAROS = os.environ.get(\'FILTRO_RAROS\', \'1\') != \'0\'\n\n'
     'def _motivos_raros(texto):\n'
     '    """Motivos por los que un reporte se ve raro ([] = normal). Nunca frena la publicación."""\n'
     '    if not (FILTRO_RAROS and filtro_raros):\n        return []\n'
     '    try:\n        return filtro_raros.motivos(texto)[:3]\n'
     '    except Exception as e:\n        print(f\'⚠️ Filtro de avisos raros falló ({str(e)[:60]})\', flush=True)\n        return []\n\n'
     'async def _avisar_dueno(canal_id, texto):\n'),
    ("        await _api_bot('sendMessage', {'chat_id': DUENO_ID, 'text': '📣 Publicado en el canal:\\n\\n' + texto, 'disable_notification': True,\n",
     "        raro = _motivos_raros(texto)\n"
     "        if raro:\n            print(f'⚠️ Aviso raro publicado ({canal_id}): ' + '; '.join(raro), flush=True)\n"
     "        cab = ('⚠️ Aviso RARO ya publicado\\nMotivo: ' + '; '.join(raro) + '\\n\\n') if raro else '📣 Publicado en el canal:\\n\\n'\n"
     "        await _api_bot('sendMessage', {'chat_id': DUENO_ID, 'text': cab + texto, 'disable_notification': not raro,\n"),
    ('        if len(mensajes) == 1:\n            _recordar(nuevos[0], mensajes[0], todos_bot, con_foto, msg.id)\n            await _avisar_dueno(nuevos[0], mensajes[0])\n',
     '        if len(mensajes) == 1:\n            _recordar(nuevos[0], mensajes[0], todos_bot, con_foto, msg.id)\n            await _avisar_dueno(nuevos[0], mensajes[0])\n'
     '        else:                                   # FILTRO_RAROS v1: reportes en varias partes, solo las partes raras\n'
     '            for nid_, m_ in zip(nuevos, mensajes):\n'
     '                if _motivos_raros(m_):\n'
     '                    _recordar(nid_, m_, todos_bot, None, msg.id)\n'
     '                    await _avisar_dueno(nid_, m_)\n'),
]
lin_v2 = [l for l in src.split('\n') if 'ARREGLO_PARTES v2' in l]
if 'FILTRO_RAROS v1' in src:
    print('YA ESTABA: el filtro ya está puesto, no hice nada'); sys.exit(0)
if not os.path.exists(os.path.join(os.path.dirname(os.path.abspath(f)), 'filtro_raros.py')):
    print('ALTO: falta filtro_raros.py al lado de', f, '— no hice nada'); sys.exit(1)
faltan = [a[:50] for a, _ in CAMBIOS if src.count(a) != 1]
if faltan or len(lin_v2) != 1:
    print('ALTO: el archivo no es como esperaba, no hice nada:', faltan or 'línea ARREGLO_PARTES v2'); sys.exit(1)
nuevo = src
for a, b in CAMBIOS:
    nuevo = nuevo.replace(a, b)
sang = lin_v2[0][:len(lin_v2[0]) - len(lin_v2[0].lstrip())]
nuevo = nuevo.replace(lin_v2[0] + '\n', lin_v2[0] + '\n' + sang + 'l = re.sub(r"\\((?:[Aa]chilles|[Aa]quiles)\\)", "(tendón de Aquiles)", l)  # ARREGLO_PARTES v3\n')
resp = f + '.antes-filtro-' + datetime.datetime.now().strftime('%Y%m%d-%H%M')
shutil.copy2(f, resp)
open(f, 'w', encoding='utf-8').write(nuevo)
try:
    py_compile.compile(f, doraise=True)
    print('OK: filtro de avisos raros puesto (etapa 1) · respaldo:', resp)
except Exception as e:
    shutil.copy2(resp, f)
    print('ERROR al revisar el archivo, dejé el original de vuelta:', e); sys.exit(1)
