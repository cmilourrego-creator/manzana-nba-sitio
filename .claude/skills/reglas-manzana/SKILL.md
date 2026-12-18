---
name: reglas-manzana
description: Reglas fijas del proyecto Manzana NBA (sitio manzanabasket.com, bots de Telegram, redes y panel). Léela al empezar cualquier trabajo del proyecto, antes de publicar, escribir contenido para redes, tocar los bots o anotar en el panel.
---

# Reglas fijas de Manzana NBA

## Cómo trabajar con el usuario
- Trabaja solo desde el teléfono, horario de Chile (UTC-3). Responde en español, corto y claro.
- Antes de publicar algo: simular/mostrar y pedir un **sí/no preciso**. Una captura o una respuesta ambigua NO es aprobación. «Publica prueba» = rama `prueba` → Vercel (manzana-nba-sitio.vercel.app); «publica oficial» = `main` → manzanabasket.com, solo con su sí explícito. Nunca force-push.
- Cada comando de SSH va en **su propio bloque de código**, uno por caja.
- Cada instalador para la VM lleva un **nombre de archivo nuevo** (ver skill `instalador-vm`).
- Al terminar una tarea, **anotarla/cerrarla en el panel**.

## Privacidad y secretos
- El correo personal del usuario es privado: no ponerlo en servicios externos.
- Nunca poner claves ni tokens en el chat. El token de GitHub de la VM (`~/bot/.env.github`) no se muestra ni se pega nunca (revisar salidas buscando `ghp_` / `github_pat_`).
- La contraseña de la llave de la app (`LEEME-llave.txt`) solo viaja como archivo, nunca escrita en el chat.

## Contenido
- **CERO picks, cuotas ni apuestas en manzanabasket.com ni en X/Instagram.** Los picks solo van en la comunidad de Telegram.
- Imágenes para redes: **sin escudos/logos de equipos y sin logos ni video oficiales de la NBA.**
- No inventar datos. Si no hay dato verificable, decirlo.
- Redes: Instagram @manzananba, X @manzanaNBA. Canal Telegram: "Manzana NBA | Lesiones".
- El usuario conoce el equipo de cada jugador; no hace falta verificar equipos para posts de lesiones.
- Emojis animados de Telegram Premium: no por ahora.
- Antes de monetizar: revisar el uso de logos/fotos de ESPN/NBA y las fuentes de datos.

## Commits
Terminar cada mensaje de commit con:
```
Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: <URL de la sesión>
```
No poner nombres de modelo en títulos/cuerpos de PR ni en comentarios de código. Las PR no se crean sin que el usuario lo pida.

## Panel de tareas
- Artefacto "admin" (el slug está en el repo privado de los bots, skill `reglas-manzana`); colecciones `tareas`, `gastos`, `metricas`.
- Leer con `db_get` (slug + path, p. ej. `tareas/t44`) o `db_list`; escribir con `db_write` (ops `merge`/`set`, con `ifVersion` si el documento ya existe).
- Tarea: `{area, estado: pendiente|hecha|fija, fecha, hecha, nota, prio, t, titulo}`. Las ids siguen la secuencia `tNN`.

## No dañar lo que funciona
Antes de cambiar algo que ya anda: probarlo en una copia o con tests, y comprobar que sigue funcionando.
