"""Manzana NBA · filtro de avisos raros (para el traductor, ~/bot/filtro_raros.py).
Mira el texto YA traducido de un reporte y dice si tiene algo raro antes de publicarlo:
  - una «parte» entre paréntesis que no es del cuerpo ni un motivo conocido: «(director)», «(de vuelta)», «(ternero)»
  - palabras en inglés que el traductor no tradujo: OUT, Questionable, ankle, knee…
  - el emoji no calza con el estado: 🚫 con PROBABLE, ✅ con BAJA…
  - la traducción no estuvo disponible
No usa IA ni internet: son reglas. Devuelve la lista de motivos (vacía = normal).
v1.2 (2026-12-26): acepta «(síntomas similares a los de una conmoción cerebral)», «(espasmos en la espalda)» y parecidos.
Probar:  python3 filtro_raros.py "🚫 Moody (director) - BAJA para el viernes"
"""
import re, sys, unicodedata

# Palabras que pueden ir dentro del paréntesis de la parte (cuerpo, lado, tipo de lesión, motivos). Sin tildes y en minúscula.
_VOCAB = set("""
tobillo tobillos rodilla rodillas pie pies dedo dedos pulgar mano manos muneca munecas codo codos hombro hombros cuello espalda lumbar
cadera caderas ingle ingles muslo muslos isquiotibial isquiotibiales cuadriceps pantorrilla pantorrillas gemelo gemelos tendon aquiles
talon planta fascia plantar costilla costillas oblicuo oblicuos abdomen abdominal pecho pectoral cabeza cara rostro ojo ojos nariz boca
mandibula diente dientes oreja labio menisco ligamento ligamentos cruzado anterior posterior medial lateral colateral rotula rotuliano
patelar aductor aductores gluteo femur tibia perone peroneo antebrazo brazo bicep biceps tricep triceps dorsal columna vertebra disco
izquierdo izquierda derecho derecha superior inferior baja alta bajo alto
esguince esguinces distension contusion contusiones fractura fracturas desgarro rotura tendinitis tendinopatia bursitis inflamacion
molestia molestias dolor dolores lesion lesiones cirugia operacion recuperacion rehabilitacion reacondicionamiento acondicionamiento
conmocion cerebral protocolo hernia deportiva gestion manejo mantenimiento carga control enfermedad enfermo gripe virus resfriado
estomacal gastrointestinal migrana deshidratacion personal personales motivos razones asuntos familiar familiares nacimiento hijo
espinilla empeine metatarso hueso huesos nervio cartilago sinovitis fascitis edema ampolla corte laceracion herida
apendicitis neumonia covid cuarentena
sintoma sintomas similar similares relacionado relacionada relacionados posible posibles leve grave cronico cronica tension rigidez espasmo espasmos irritacion hinchazon
descanso suspension suspendido suspensión liga desarrollo asignacion asignado g league dos vias contrato via twoway nba gleague
de del en el la los las y por con sin e a al o u un una
""".split())

_INGLES = re.compile(r"\b(?:out|questionable|doubtful|available|probable to play|game[- ]time decision|injury management|ankle|knee|"
                     r"hamstring|calf|groin|illness|sore(?:ness)?|strain|sprain|left|right|back spasms|rest|day-to-day|will not play|"
                     r"ruled out|upgraded|downgraded|listed)\b", re.I)

_EMOJI_ESTADO = {"🚫": ("BAJA",), "❓": ("DUDOSO", "DUDOSA", "CUESTIONABLE", "DECISIÓN"), "🟡": ("PROBABLE",), "✅": ("DISPONIBLE", "NO FIGURA", "REGRES")}
_ESTADOS = ("BAJA", "DUDOSO", "DUDOSA", "CUESTIONABLE", "PROBABLE", "DISPONIBLE")
_PARENTESIS = re.compile(r"\(([^()]{1,60})\)")
_NO_ES_PARTE = re.compile(r"^(?:parte m[eé]dico|informe de lesiones|v[ií]a .*|seg[uú]n .*|\d+.*|[A-Z]{2,4}"
                          r"|(?:el |este |pr[oó]ximo )?(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?: .*)?"
                          r"|hoy|ma[nñ]ana|anoche|esta noche|pasado ma[nñ]ana)$", re.I)
# v1.1: los avisos de alineaciones/quintetos llevan el día entre paréntesis «(viernes)»: no es una parte del cuerpo
_ALINEACION = re.compile(r"alineaci[oó]n|alineaciones|titulares|quinteto|abridores", re.I)


def _plano(x):
    n = unicodedata.normalize("NFD", x.lower())
    return "".join(c for c in n if unicodedata.category(c) != "Mn")


def parte_rara(p):
    """'(director)' -> 'director'; '(contusión en el cuádriceps)' -> None (es normal)."""
    if _NO_ES_PARTE.match(p.strip()):
        return None
    palabras = re.findall(r"[a-zñ]+", _plano(p))
    if not palabras:
        return None
    raras = [w for w in palabras if w not in _VOCAB]
    if p.strip().lower() in ("de vuelta", "atras", "atrás"):
        raras = raras or [p.strip()]
    return " ".join(raras) if raras else None


def motivos(texto):
    """Lista de motivos por los que el reporte se ve raro. [] = se ve normal."""
    out = []
    if "traducción no disponible" in texto.lower():
        out.append("la traducción no estuvo disponible (texto en inglés)")
    for linea in texto.split("\n"):
        l = linea.strip()
        if not l or re.search(r"v[ií]a @\w+", l, re.I) or re.search(r"reporte de lesiones nba", l, re.I):
            continue
        # solo el paréntesis de la PARTE: el que va justo después del nombre, antes del « - ESTADO».
        # Los del final («(parte médico)», «(rebajado)», «(actualizado)») son notas, no partes.
        guion = re.search(r"\s[-–]\s", l)
        cab = l[:guion.start()] if guion else l
        for p in ([] if _ALINEACION.search(texto) else _PARENTESIS.findall(cab)[:1]):
            r = parte_rara(p)
            if r and (p.strip().lower() in ("de vuelta", "atrás", "atras") or len(r.split()) <= 3):
                out.append(f"parte rara «({p.strip()})»")
        m = _INGLES.search(l)
        if m:
            out.append(f"palabra en inglés «{m.group(0)}»")
        u = l.upper()
        for emo, validos in _EMOJI_ESTADO.items():
            if l.startswith(emo):
                hay = lambda e: re.search(r"\b" + e + r"\b", u)          # «BAJA» sí, «REBAJADA» no
                otros = [e for e in _ESTADOS if hay(e) and e not in validos]
                if otros and not any(hay(v) for v in validos):
                    out.append(f"el emoji {emo} no calza con «{otros[0]}»")
    vistos = []
    return [m for m in out if not (m in vistos or vistos.append(m))]


if __name__ == "__main__":
    for t in sys.argv[1:]:
        print(t, "->", motivos(t) or "normal")
