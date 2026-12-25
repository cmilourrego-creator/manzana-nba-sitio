# Agrega /revisar al bot de comandos (VM, servicio nbabot_cmd → ~/bot/bot_comandos.py). 2026-12-25.
# Necesita ~/bot/revisar.py al lado. Solo responde al dueño, en el chat privado (los demás no reciben nada).
# Uso en la VM: python3 parche_revisar.py ~/bot/bot_comandos.py   (hace respaldo, revisa el archivo y no repite si ya está)
import sys, os, shutil, py_compile, datetime
f = sys.argv[1]
src = open(f, encoding='utf-8').read()
lin = src.split('\n')
ancla = [i for i, l in enumerate(lin) if l.strip() == '@client.on(events.InlineQuery)']
NUEVO = '''    @client.on(events.NewMessage(pattern=r"^/revisar(@\\w+)?$"))   # REVISAR v1
    async def _revisar(e):
        import revisar
        if not e.is_private or not revisar.es_dueno(e.sender_id):
            return                                   # solo el dueño, en privado; a los demás no se les responde
        espera = await e.respond("🔎 Revisando… (unos segundos)")
        try:
            txt = await asyncio.to_thread(revisar.informe)
        except Exception as err:
            txt = f"⚠️ La revisión falló: {type(err).__name__}"
        try:
            await espera.edit(txt, link_preview=False)
        except Exception:
            await e.respond(txt, link_preview=False)
'''
if 'REVISAR v1' in src:
    print('YA ESTABA: /revisar ya está puesto, no hice nada')
elif len(ancla) != 1:
    print('ALTO: encontré', len(ancla), 'lugares para ponerlo, no hice nada')
elif not os.path.exists(os.path.join(os.path.dirname(os.path.abspath(f)), 'revisar.py')):
    print('ALTO: falta revisar.py al lado de', f, '— no hice nada')
else:
    i = ancla[0]
    resp = f + '.antes-revisar-' + datetime.datetime.now().strftime('%Y%m%d-%H%M')
    shutil.copy2(f, resp)
    lin[i:i] = NUEVO.split('\n')
    open(f, 'w', encoding='utf-8').write('\n'.join(lin))
    try:
        py_compile.compile(f, doraise=True)
        print('OK: /revisar puesto · respaldo:', resp)
    except Exception as e:
        shutil.copy2(resp, f)
        print('ERROR al revisar el archivo, dejé el original de vuelta:', e)
        sys.exit(1)
