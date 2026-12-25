# Arreglo del traductor de lesiones (VM, servicio nbabot → ~/bot/main.py), aplicado el 2026-12-25.
# Agrega en corregir_traduccion: «(de vuelta)/(atrás)» → «(espalda)» y «(ternero)/(becerro)» → «(pantorrilla)».
# Uso en la VM: python3 parche_espalda2.py ~/bot/main.py   (hace respaldo, revisa el archivo y no repite si ya está)
import sys, shutil, py_compile, datetime
f = sys.argv[1]
src = open(f, encoding='utf-8').read()
lin = src.split('\n')
idx = [i for i, l in enumerate(lin) if 'informe de lesiones' in l and '(parte médico)' in l and 'out.append' in l]
if 'ARREGLO_PARTES' in src:
    print('YA ESTABA: el arreglo ya está puesto, no hice nada')
elif len(idx) != 1:
    print('ALTO: encontré', len(idx), 'lugares, no hice nada')
else:
    i = idx[0]; sang = lin[i][:len(lin[i]) - len(lin[i].lstrip())]
    resp = f + '.antes-espalda-' + datetime.datetime.now().strftime('%Y%m%d-%H%M')
    shutil.copy2(f, resp)
    lin.insert(i, sang + 'l = re.sub(r"\\((?:[Dd]e vuelta|[Aa]trás)\\)", "(espalda)", re.sub(r"\\((?:[Tt]ernero|[Bb]ecerro)\\)", "(pantorrilla)", l))  # ARREGLO_PARTES v1')
    open(f, 'w', encoding='utf-8').write('\n'.join(lin))
    try:
        py_compile.compile(f, doraise=True)
        print('OK: arreglo puesto · respaldo:', resp)
        print('\n'.join(str(n + 1) + ': ' + lin[n][:150] for n in range(i - 2, i + 2)))
    except Exception as e:
        shutil.copy2(resp, f)
        print('ERROR al revisar el archivo, dejé el original de vuelta:', e)
        sys.exit(1)
