# Arreglo del traductor de lesiones (VM, servicio nbabot → ~/bot/main.py), 2026-12-25 (v2).
# Google Translate pone «(director)» o «(jefe)» por «(head)». Cambia la línea «ARREGLO_PARTES v1» por la v2,
# que además corrige eso a «(cabeza)». Mantiene lo de la v1: «(de vuelta)/(atrás)» → «(espalda)», «(ternero)/(becerro)» → «(pantorrilla)».
# Uso en la VM: python3 parche_cabeza.py ~/bot/main.py   (hace respaldo, revisa el archivo y no repite si ya está)
import sys, shutil, py_compile, datetime
f = sys.argv[1]
src = open(f, encoding='utf-8').read()
lin = src.split('\n')
V2 = 'l = re.sub(r"\\((?:[Dd]irector|[Jj]efe)\\)", "(cabeza)", re.sub(r"\\((?:[Dd]e vuelta|[Aa]trás)\\)", "(espalda)", re.sub(r"\\((?:[Tt]ernero|[Bb]ecerro)\\)", "(pantorrilla)", l)))  # ARREGLO_PARTES v2'
idx = [i for i, l in enumerate(lin) if 'ARREGLO_PARTES v1' in l]
if 'ARREGLO_PARTES v2' in src:
    print('YA ESTABA: el arreglo v2 ya está puesto, no hice nada')
elif len(idx) != 1:
    print('ALTO: encontré', len(idx), 'líneas con ARREGLO_PARTES v1, no hice nada')
else:
    i = idx[0]; sang = lin[i][:len(lin[i]) - len(lin[i].lstrip())]
    resp = f + '.antes-cabeza-' + datetime.datetime.now().strftime('%Y%m%d-%H%M')
    shutil.copy2(f, resp)
    lin[i] = sang + V2
    open(f, 'w', encoding='utf-8').write('\n'.join(lin))
    try:
        py_compile.compile(f, doraise=True)
        print('OK: arreglo v2 puesto · respaldo:', resp)
        print(str(i + 1) + ': ' + lin[i][:160])
    except Exception as e:
        shutil.copy2(resp, f)
        print('ERROR al revisar el archivo, dejé el original de vuelta:', e)
        sys.exit(1)
