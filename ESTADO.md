# ESTADO · Manzana NBA (para una sesión nueva)

Foto al 2027-01-02, versión **v314** del sitio (oficial y prueba iguales). Historial detallado: `HISTORIAL.md`.
Dueño: Camilo Urrego. Español, corto y claro; trabaja desde el celular (hora de Chile, UTC-3).
Reglas fijas: `CLAUDE.md` y `.claude/skills/` (`reglas-manzana`, `publicar-sitio`). Este archivo no las reemplaza.

> Lo que NO está en el repo y no pude verificar: el panel de tareas (t101 y demás), la VM, los tokens, la configuración de Cloudflare/Vercel. Va marcado «por confirmar».

---

## 1. Arquitectura

**Sitio** (repo `manzana-nba-sitio`, web https://manzanabasket.com)
- `index.html` (~3.200 líneas): HTML y CSS. `app.js` (~7.400 líneas): todo el JavaScript. Se carga con `app.js?v=vNNN`.
- `tailwind.css`: Tailwind v3 ya compilado. Si se agregan clases nuevas hay que regenerarlo (comando en `README.md`) y subir su `?v=`.
- `sw.js`: service worker (app instalable). HTML y datos propios: red primero; íconos: copia guardada primero; ESPN y GitHub no se tocan. Si la página tarda más de 4 s, muestra la copia guardada.
- `manifest.json`, íconos, `_headers`, `privacidad.html`, `sitemap.xml`, `robots.txt`, `.well-known/assetlinks.json` (app Android), carpeta `android/` (envoltorio de la app).
- Sin servidor propio: la página llama directo desde el navegador a ESPN (`site.api.espn.com`, `site.web.api.espn.com`, fotos en `a.espncdn.com`) y lee los datos diarios de GitHub.
- Guarda en el teléfono (localStorage): favoritos («Mis equipos»), filtros, caché de ids y de fichas de equipo, banner del canal, tarjeta cerrada. Nada de cuentas.

**Datos** (repo aparte `manzana-nba-datos`, rama `main`)
- `datos_nba.json` (~530 KB): percentiles y promedios de temporada por jugador. `lesiones.json` (~50 KB): lesiones traducidas del canal de Telegram.
- Los escriben scripts de la VM (traen un commit tipo «datos NBA AAAA-MM-DD»). **No se editan a mano.**
- La página los lee de `raw.githubusercontent.com/.../manzana-nba-datos/main/`. La copia `datos_nba.json` del sitio es solo respaldo.

**Worker de Cloudflare** (`worker/og.js`, `wrangler.jsonc`, `cf-build.sh`, carpeta `og/`)
- El sitio se sirve como Cloudflare Worker con archivos estáticos (`dist/`). El worker solo actúa en la portada con `?j=` (jugador) o `?cmp=` (comparación) **y solo para lectores de vista previa** (WhatsApp, X, Telegram, etc.): devuelve la vista previa con imagen y números del jugador. Todo lo demás y cualquier error pasan directo a los archivos.
- `cf-build.sh` copia los archivos del sitio a `dist/` y genera una imagen por jugador (`og/generar.mjs`, Playwright). Si falla, el sitio se publica igual sin imágenes. Deja el resultado en `dist/og-estado.txt` para diagnosticar.
- Los números salen de `manzana-nba-datos` (con 30 min de caché); si no responde, se usan los de la compilación.
- Si se suma un archivo nuevo al sitio, **agregarlo a `cf-build.sh`** o no llega a producción.

**Bots** (`bot/` + `.github/workflows/`, corren desde `main`)
- X vía Typefully (@manzanaNBA) y canal/grupo de Telegram. Detalle completo en `bot/README.md`.
- `tweet-previa.yml`: cada 15 min; crea el hilo 30 min antes del primer partido (bajas clave + proyecciones).
- `tweet-resultados.yml`: cada 20 min de noche; publica al terminar la jornada (resultados + un destacado por partido) con respaldo en la mañana.
- `telegram-semanal.yml`: encuesta rotativa los lunes. `telegram-traspasos.yml`: avisa traspasos cada 30 min.
- Todos revisan antes si el post del día ya existe, para no repetir. Un secreto faltante = el bot publica solo en X.
- **Bot traductor de lesiones**: vive en la VM, no en este repo. Alimenta `lesiones.json`. No tocarlo sin respaldo.

---

## 1b. Respaldos de datos (revisado 2027-01-01)

Qué pasa si falla cada fuente. ⚠️ = hueco encontrado (ver ideas de la semana).

| Dato | Fuente principal | Respaldo 1 | Respaldo 2 | Si todo falla |
|---|---|---|---|---|
| ESPN: marcadores, partidos, posiciones, lesiones, equipos, plantillas, jugadores | El teléfono directo a ESPN | manzanabasket.com/api/espn (worker/espn.js). Entra si el teléfono no llega a ESPN o si ESPN tarda 4 s (a los 6 s igual en paralelo); se recuerda 20 min | Copia guardada en D1 (tabla espn_copias, hasta 48 h) si ESPN entero no responde o da 5xx | Mensaje claro y botón Reintentar |
| Estadísticas de temporada (datos_nba.json, NBA.com) | VM ~06:00 Chile → GitHub raw (repo manzana-nba-datos) | datos_nba.json fijo de la página, con aviso «datos con más de un día» ⚠️ la copia es del 3-dic | — | Páginas de estadísticas sin datos |
| Reportes del canal de lesiones (lesiones.json) | Bot traductor de la VM → GitHub raw | lesiones.json fijo ⚠️ no existe (404) | Parte de ESPN, con aviso «No pude leer el canal» | — |
| «Sin él» | /api/sinel.json (KV, bot/sin-el.mjs, 10:23 y 15:23) | — | — | Lesiones se ve igual, sin la fila «Sin él» |
| Defensa por posición | /api/defpos.json (bot sin-el) | defpos.json fijo (25-dic) | — | Se oculta esa parte |
| Zonas de tiro | /api/zonas.json (bot sin-el) | zonas.json fijo (29-dic) | — | Se oculta esa parte |
| Novatos | /api/novatos.json (bot/novatos.mjs, mismo workflow) | novatos.json fijo (31-dic) | — | Mensaje + Reintentar |
| Números de jugadores para caras | /api/jugadores.json (bot/novatos.mjs), guardado 3 días en el teléfono | jugadores.json fijo (31-dic) | Plantilla del equipo (ESPN) y luego buscador de ESPN | Logo del equipo o iniciales |
| Fotos | ESPN CDN (caras chicas 192×140, imágenes para redes 350×254) | — | — | Logo o iniciales |
| Dobles-dobles / triples-dobles | ESPN byathlete (pasa por el respaldo /api/espn, sin copia guardada) | — | — | Mensaje + Reintentar |
| Ataque y defensa cada 100 posesiones | ESPN byteam | Vuelve a «Por partido» con aviso | — | — |
| Votos «¿A quién apoyas?» | D1 (tabla votos) | — | — | No se muestra el resultado; el resto sigue |
| Vigilancia | Guardia (Worker, cada 10 min) + vigilante externo (GitHub, cada 15 min) + revisión diaria cada 3 h | — | — | Aviso por Telegram a Camilo |

Nota D1: espn_copias pesaba 116 MB el 31-dic (499 copias en ~21 h; se borra lo de más de 48 h). Límite gratis: 500 MB por base (votos, visitas y errores están en la misma base).

## 2. Cómo se publica

Tres escalones, siempre en este orden (detalle en la skill `publicar-sitio`):

1. **Rama de trabajo** (`claude/...`): se hace y prueba el cambio. No publica nada.
2. **«Publica prueba»** = subir a la rama `prueba` → Vercel (`manzana-nba-sitio.vercel.app`). No toca manzanabasket.com. Es para que Camilo lo vea en su teléfono.
3. **«Publica oficial»** = subir a `main` → manzanabasket.com (Cloudflare). Solo con su **sí explícito** tras verlo en prueba. Una captura o respuesta ambigua no cuenta.

Reglas:
- `prueba` va igual o por delante de `main`. Pasar a `main` es avance rápido (`git merge-base --is-ancestor origin/main origin/prueba`). **Nunca force-push.**
- Trabajar sobre `origin/main` (la `main` local suele estar vieja).
- Cada cambio visible sube la versión en 4 lugares que deben coincidir: `VERSION` en `sw.js`, `<span id="app-ver">` en `index.html` y las dos referencias `app.js?v=` (preload y script). Comprobar con `grep -o 'v[0-9]\{3\}' sw.js index.html | sort | uniq -c`.
- Probar antes con Playwright (sin errores de consola, sin saltos de diseño, en móvil). No gastar despliegues en publicaciones fallidas.
- Cambios solo de bots, `.md` o `.github` no cambian el sitio: Netlify los ignora (`netlify.toml`). Netlify hoy solo redirige a manzanabasket.com.
- Un commit de documentación como este va con `[skip ci]`.
- Los bots corren desde `main`: lo que está solo en `prueba` no les afecta.
- Al terminar una tarea, anotarla en el panel (skill `reglas-manzana`).

---

## 3. Decisiones tomadas y por qué

- **Cero apuestas**: nada de picks, Over/Under ni cuotas en el sitio ni en X/Instagram. Los picks solo van en la comunidad de Telegram.
- **Textos de tweets**: personales, no van en la página pública.
- **Marca**: «Manzana NBA», firma @manzanaNBA; fondo negro, tarjeta oscura, percentiles rojo/naranja/amarillo/verde. Sin escudos de equipos ni logos oficiales NBA en imágenes para redes.
- **Sin servidor propio**: la página consulta ESPN y GitHub directo. Más simple y barato, pero depende de que ESPN responda (de ahí los límites de tiempo y reintentos).
- **Netlify → Cloudflare**: el sitio oficial es Cloudflare; Netlify solo redirige. Se evita gastar créditos de despliegue.
- **Worker solo para vista previa**: los enlaces `?j=`/`?cmp=` necesitan metaetiquetas por jugador, que un sitio estático no puede dar. Así el resto no se arriesga.
- **Rama `prueba` = producción de Vercel**: permite ver en el teléfono real sin tocar lo oficial.
- **Rendimiento móvil primero**: sin fuentes ni librerías pesadas (PageSpeed móvil ~82).
- **Datos del día vía GitHub**, no del repo del sitio, para actualizar sin publicar el sitio.
- **Favoritos solo en el teléfono** (localStorage): sin cuentas ni datos personales.
- **Clima de diseño reciente**: tarjetas nítidas con más contraste (v158/v159); botones de redes parejos y Telegram con marco de 4 colores (v168); sin leyenda de colores en la ficha de equipo, el color de cada cuadro basta (v173).

---

## 4. Estado actual (2027-01-02)

- **Sitio:** v314 en oficial (manzanabasket.com) y en prueba; `main` = `prueba`.
- **Detalle de todas las versiones (v156–v314) y de los avisos:** `HISTORIAL.md`. No se lee siempre; buscar ahí con `grep` solo si hace falta.
- **Cómo anotar aquí:** cada tarea nueva suma UNA fila corta (1–2 líneas) en «Últimos cambios». Si la tabla pasa de ~10 filas, mover las más viejas al final de `HISTORIAL.md`. El detalle largo (medidas, causas, pruebas) va en `HISTORIAL.md`, no aquí.

**Últimos cambios**

| Versión | Qué hizo | Estado |
|---|---|---|
| v307 | Zona de toque de ~44 px en botones chicos | OFICIAL |
| v308 | «Por posición»: defensa de cada equipo contra G/F/C (idea de Daniel Martínez, Facebook) | OFICIAL |
| v309 | «Ver jugadas» en vivo y flechita en los jugadores del partido | OFICIAL |
| v310 | Buscador: equipos con récord, partido de hoy y plantel | OFICIAL |
| v311 | «Por posición» como imagen para compartir | OFICIAL |
| robot | `scripts/revisar-secciones.cjs` pasa a 13 revisiones (rama de trabajo; lo usa la revisión diaria) | LISTO |
| v312 | Primera visita ~0,5 s más rápida de día (no espera la jornada de ayer si no puede haber partido en vivo) | OFICIAL |
| v313 | Lesiones: en pantallas angostas (≤374 px, letra grande) el valor del equipo baja de línea | OFICIAL |
| v314 | Buscador: con lesión y «Guardado» las etiquetas van apiladas; el nombre ya no se corta | OFICIAL |
| ESTADO | ESTADO.md acortado (140 KB → 17 KB); historial a `HISTORIAL.md` | HECHO |

**Ideas simuladas sin decidir (falta el sí de Camilo)**
- Repetición del partido (cancha con cada tiro de ESPN): `simulaciones/jugadas/repeticion.html`.
- Velocidad: partir `app.js` en partes ahorraría ~0,5 s más en la primera visita; no recomendado por ahora (cambio grande y riesgoso). Medidas en `HISTORIAL.md` («Plan velocidad celular» y v312).

---

## 5. Trampas y errores ya encontrados

- **Versiones desparejas**: olvidar uno de los 4 lugares de versión deja celulares con código viejo o el service worker sin renovar.
- **Service worker**: si algo «no se actualiza», casi siempre es caché. Subir `VERSION` obliga a todos a tomar la nueva.
- **Cloudflare no corría `cf-build.sh`**: el comando de compilación configurado no era ese, y las imágenes no se generaban. Solución: `build.command` dentro de `wrangler.jsonc` (así lo ejecuta el propio deploy). No quitarlo.
- **Vista previa con datos viejos**: antes usaba la copia vieja del repo; ahora toma `manzana-nba-datos` (v157).
- **ESPN lento o caído**: sin límite de tiempo la pantalla quedaba cargando para siempre (v160). Toda llamada nueva a ESPN necesita límite, reintento y botón Reintentar.
- **Ficha de equipo «No pudimos cargar»**: faltaban datos de posiciones (v170). La lista de lesiones de ESPN se usa para completar la del canal.
- **Texto «sin bajas · completo» engañoso** con bajas sin peso en puntos (v174).
- **Botón de Telegram**: varias idas y vueltas de diseño (v163 a v168). Antes de volver a tocarlo, ver esos commits.
- **Favoritos**: la cinta con texto «Juega tu equipo» se quitó en v175 y se volvió a poner sin texto en v176. No repetir el ciclo: queda solo la ★ dorada centrada.
- **Sandbox**: manzanabasket.com no se alcanza desde aquí; probar en local (`python3 -m http.server`) o en Vercel. ESPN sí se puede usar para pruebas con datos reales.
- **Nunca** claves ni tokens en el código o el chat (van en `.env` / secretos de GitHub). El token de la VM no se muestra nunca.
- **Bot de lesiones**: no tocar sin respaldo.
- `bot/`: probar siempre con `--solo-imagen` o modo `borrador` antes de publicar; con `TELEGRAM_PRUEBA` definido todo va al chat de prueba.

---

## 6. Tareas programadas y pendientes

**Programadas (automáticas, en GitHub Actions; horas UTC en el cron, Chile = UTC-3)**
- Previa: cada 15 min entre 14:00 y 04:59 UTC.
- Resultados: cada 20 min entre 01:00 y 09:59 UTC, más respaldo 12:07, 13:07 y 14:07 UTC.
- Encuesta semanal de Telegram: lunes 16:13 UTC (13:13 Chile).
- Traspasos: minutos 11 y 41 de cada hora.

**Pendientes**
- **3 de enero:** quitar lo de Año Nuevo (`mzAnoNuevo`, CSS `#mz-ano`, gorrito, etiqueta «Año Nuevo», clave `mz_ano2027`).
- **Después del 9 de enero:** quitar las etiquetas «Nuevo» (`MZ_NUEVO_HASTA`).
- **Lunes 4 de enero ~10:45 Chile:** confirmar que llegó el primer resumen semanal.
- Revisión diaria automática cada 3 h (`scripts/revision-diaria.sh`); si todo sale ✅ se responde en una línea.
- **t101: por confirmar.** No aparece en el repo ni en los commits; vive en el panel de tareas (artefacto «admin», colecciones `tareas`, `gastos`, `metricas`; el slug está en el repo privado de los bots). Una sesión nueva debe leerlo con `db_get` (`tareas/t101`) antes de actuar, y preguntarle a Camilo si hay duda. Lo mismo vale para cualquier otro `tNN`.
- Tarjetas de «Destacados»: la foto PNG del jugador la manda Camilo; datos de ESPN y NBA.com (skill `manzana-nba-destacado`).
- Antes de monetizar: revisar el uso de logos/fotos de ESPN/NBA y las fuentes de datos.
- Emojis animados de Telegram Premium: no por ahora.
- **Fuentes alternas a ESPN (anotado 2026-12-30, pedido de Camilo).** Hoy: si el teléfono no llega a ESPN, va por el respaldo /api/espn/ (v276–v277). Si ESPN entero se cae, el respaldo también falla. Opciones, de más barata a más cara:
  1. **Copia guardada en el servidor** (HECHO en v278): el reloj de 5 min del Worker guarda en KV la última respuesta buena de marcadores, posiciones y lesiones; si ESPN no responde, /api/espn/ entrega esa copia con «datos de hace X min». Gratis; sirve para caídas cortas.
  2. **NBA.com en vivo como segunda fuente:** cdn.nba.com/static/json/liveData/ (marcador del día, boxscore y jugadas en JSON público). Sirve para marcadores y boxscores en vivo si ESPN falla. Ojo: ids de partido distintos (cruzar por fecha y equipos); probar CORS y estabilidad antes. stats.nba.com no sirve (bloquea).
  3. **Ya independiente de ESPN:** las estadísticas de temporada (datos_nba.json de la VM, NBA.com) y «Sin él».
  4. **APIs pagadas** (API-Sports, balldontlie, SportsDataIO, Sportradar): estables y con soporte, desde planes de pocos dólares hasta cientos al mes; revisar precio, límites y licencia de uso público antes de decidir. Solo si el sitio crece o se monetiza.
- **Bot de estado con IA:** publicado (v275); falta que Camilo cargue ANTHROPIC_API_KEY en Cloudflare y avise, para llamar /api/estado-bot/conectar.

---

## 7. Avisos de equipos favoritos (resumen; detalle en HISTORIAL.md)

- En producción desde 2026-12-21. El chequeo automático corre en el Worker de Cloudflare (`worker/cron.js`, cada 5 min): lesiones de las últimas 3 h y «tu equipo juega pronto». Los workflows `avisos-*.yml` de GitHub quedan sin horario (solo ensayo manual).
- Suscripciones en KV `manzana-avisos`; envío con `worker/push.js` (web push + VAPID, sin librerías). Secretos `ENVIO_TOKEN` y `VAPID_PRIVADA` en Cloudflare (nunca en el chat ni el repo).
- Diagnóstico (POST con `Authorization: Bearer ENVIO_TOKEN`): `/api/push/ultimo`, `/api/push/revisar` (ensayo), `/api/push/enviar` con `"ensayo":true` (solo cuenta).
- La rama `prueba` (Vercel) no ejecuta el Worker: los avisos solo se prueban en oficial. En iPhone solo funcionan con la página instalada en la pantalla de inicio.
- Si cambia lo que se guarda, actualizar `privacidad.html` (sección 3).

**Ojo al publicar:** Cloudflare (Workers Builds) **no publica** si el último commit de `main` dice `[skip ci]`. El commit de código debe ir a main solo, o el de ESTADO con `[skip ci]` después de que el de código ya se publicó.
