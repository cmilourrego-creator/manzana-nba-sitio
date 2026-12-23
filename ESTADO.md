# ESTADO · Manzana NBA (para una sesión nueva)

Foto al 2026-12-21, versión **v176** del sitio. `main` y `prueba` apuntan al mismo commit (`66cc701`).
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

## 4. Versiones recientes (v156 a v176)

| Versión | Qué hizo |
|---|---|
| v156 | Comparador de hasta 3 jugadores con enlace para compartir (`?cmp=`). |
| v157 | Vista previa con los números del día y nombres con mayúsculas reales («LeBron», «DeMar», «Jokić»). El worker y la compilación leen de `manzana-nba-datos`. |
| v158 | Estilo de tarjetas nítidas (capas, borde fino, brillo y sombra; textos secundarios más legibles). |
| v159 | Tarjetas con más contraste (recuadros más claros, borde y sombra más marcados). |
| v160 | El partido ya no se queda en «Abriendo partido…» si ESPN no responde: límite 9 s, un reintento, aviso a los 5 s y botón Reintentar. |
| v161 | Pérdidas de balón (PÉRD) en el Analizador; partidos sin el dato quedan fuera del cálculo. |
| v162 | «Anoche/Hoy» en la fecha de la jornada, pie «Estadísticas de temporada», etiquetas PTS/REB/AST en Carrera al MVP, menú inferior con más aire. |
| v163 | En celular, X y Telegram salen de la cabecera; queda un botón cuadrado de Telegram junto al buscador y las redes completas al final. |
| v164 | «Mis equipos» muestra solo los favoritos que juegan ese día, con ★ Editar; botón azul de Telegram «Canal»; título «Hoy · N partidos». |
| v165 | El botón de Telegram vuelve al estilo de v163; se mantiene lo demás de v164. |
| v166 / v167 | Pruebas del botón de Telegram azul con «Canal» y luego marco naranja (solo en prueba). |
| v168 | Marco con los 4 colores del logo en el botón de Telegram; Mis equipos solo con los que juegan ese día. |
| v169 | Buscador de jugadores y equipos (sin botón Buscar) y ficha de equipo: récord, promedios, jugadores y calendario. |
| v170 | Ficha de equipo con datos de posiciones (arregla «No pudimos cargar el equipo») y lesiones completadas con la lista oficial de ESPN. |
| v171 | Ficha de equipo con colores (verde bueno, rojo malo) y explicación de Local/Visita, Racha y Diferencia. |
| v172 | Explicación dentro de cada cuadro de la ficha (parejo) y leyenda de colores centrada. |
| v173 | Se quita la leyenda de colores. |
| v174 | Un equipo con bajas sin peso en puntos ya no dice «sin bajas · completo»: muestra «1 baja» y el nombre. |
| v175 | Sin la cinta «Juega tu equipo» en partidos de tus favoritos (queda la ★ junto al nombre). |
| v176 | La cinta dorada de favoritos se mantiene, sin texto (solo la ★ centrada). |
| v177 (oficial desde 2026-12-21) | Avisos de equipos favoritos, fases 1 y 2: botón «Activar avisos» dentro de «Mis equipos», suscripción web push y envío de la lista de equipos al servicio. `sw.js` ya sabe mostrar avisos. Ver sección 7. |
| v178 | Botón «🔔 Avisos» visible en la pantalla Mis equipos; abre el panel de avisos y se pone verde con «Avisos activos» cuando están activados en ese teléfono. |
| v179 | Avisos y Editar pasan a una fila propia, dos botones iguales; Avisos sin activar lleva el marco de los 4 colores del logo (como el botón de Telegram). |
| v180 | La hora del aviso de partido sale solo en la hora de cada teléfono: el aviso lleva `inicio` (UTC), el texto ya no trae la hora de Chile y `sw.js` (`cuerpoAviso`) agrega solo la hora «(H:MM)». Un aviso sin `inicio` (o un teléfono con service worker viejo) no muestra hora. |
| v181 (prueba) | El aviso de partido muestra solo la hora local, sin la palabra «tu hora»: «Knicks en Cavaliers · empieza en 30 min (9:00 PM)». |
| v182 (oficial, 2026-12-22) | **Negro HD.** Boxscore de equipo rediseñado: filas negras, 8 columnas iguales (PTS/REB/AST quedan sobre PÉRD/FP/+/-), pestaña activa blanca, sin degradados ni logos de equipo de fondo; glosario al final (siglas, colores de tiro por TC/3P/TL, faltas, dorado) con enlace «¿Qué significa cada sigla? ↓». En toda la página los fondos oscuros azulados pasan a negros neutros (script que solo cambia grises azulados oscuros; no toca colores de equipos ni verdes/rojos/ámbar). Las tarjetas con color de equipo (partidos, líderes) se mantienen. Sin errores, CLS 0. |
| v183 (oficial, 2026-12-22) | Revisión con las skills de diseño (frontend-design y web-design-guidelines). Rótulos de sección en tipo oración, sin mayúsculas espaciadas (Resumen, boxscore, «Hoy · 10 partidos», buscador, posiciones); se quitó el rótulo «Así va el partido» sobre el titular; sin flechas › → al final de botones y enlaces; «DNP / Inactivos» pasa a «No jugaron»; «Totales de Hornets». Siguen en mayúsculas los datos y estados (EN VIVO, Q4, siglas, chips como DOBLE-DOBLE, nombres grandes de Líderes). **Arreglo:** con menos de 1 min el reloj salía en inglés («31.6 - 4th»); ahora «Q4 31.6». Además: `color-scheme: dark`, `translate="no"` en el nombre de la marca, «…» en mensajes de carga, borde de foco naranja al usar teclado (no en campos de texto) y más contraste en etiquetas pequeñas del boxscore. Sin errores, CLS 0. |
| v184 (oficial, 2026-12-22) | Segunda tanda de las skills de diseño. **Una fuente de títulos en la interfaz:** marcadores, horas y títulos pasan de Archivo Black a Bebas Neue (Archivo Black queda solo para la tarjeta del jugador y las imágenes para redes; en Inicio ya no se descarga). **Naranja solo para acciones:** lo seleccionado (día, filtros, pestañas, barra inferior, «Elegir») va en blanco sobre negro; el naranja queda en botones que hacen algo (APP, Enviar dato, Crear tarjeta, Descargar). **Letra mínima 10 px** (48 reglas subidas; no toca la tarjeta ni las imágenes). **Enlace directo a cada partido:** `?partido=ID` abre el boxscore; botón 🔗 en la cabecera del boxscore (comparte o copia). Filas tocables usables con teclado, menos movimiento si el teléfono lo pide, «Saltar al contenido», listas desplegables oscuras en Windows. Lesiones sin cambios (31 tarjetas, ~1000 nodos: no hace falta). El salto del aviso se arregló en v186. |
| v185 (oficial, 2026-12-22) | Hora de los partidos por jugar en Inicio sube de 32 a 42 px (marcador 50 px), para que se vea más pareja con los resultados. |
| v186 (oficial, 2026-12-22) | **Sin saltos en Inicio.** El aviso «🚨 X, baja» que llega a los ~4 s ya no se mete sobre los partidos: aparece flotando sobre la barra de abajo 9 s (tocarlo abre Lesiones) y queda guardado, así la próxima visita sale en su lugar desde el inicio; con la página abierta no se quita. La franja «N. Powell 32 PTS · EN VIVO» va dentro de la lista de partidos (primera fila), así se pinta junto con ellos. CLS de Inicio: 0,09 → 0,004. |
| v187 (oficial, 2026-12-22) | **«¿A quién apoyas?»** en el Resumen del boxscore (en vivo y terminado) y en la previa. Apoyo de los hinchas, no pronóstico. Un voto por dispositivo y partido (código al azar en `localStorage` `mz_disp`), se puede cambiar hasta que termina; el resultado se ve después de votar; terminado sin votos no se muestra. Si los dos equipos tienen color parecido, el local va en blanco. Servidor: `worker/votos.js` (`/api/votos/ver` y `/api/votos/votar`), base D1 **manzana-votos** (id f2b46dde-da4b-4528-aca1-8d4c01390282, tabla `votos`), valida con el marcador de ESPN que el partido no haya terminado. La copia de prueba usa el servicio oficial. **Servidor activo en manzanabasket.com desde 2026-12-22** (solo el commit del worker pasó a main; la tarjeta sigue solo en prueba). Probado de verdad: votar, ver, rechazo de terminados y de otros sitios; voto de prueba borrado (base en 0). Política de privacidad: nueva sección 4. Además: el aviso flotante de lesión ya no queda encima del boxscore (z-index 45). Límite: alguien podría votar varias veces borrando los datos del navegador. |
| v188 (oficial, 2026-12-22) | **Boxscore más legible** (Camilo: «muy oscuro, difícil de leer»). Fondo sigue negro; tarjetas de jugador, pestañas, marcador y tarjetas del Resumen pasan de #0A0A0A a #181818 con borde #2E2E2E; etiquetas (TC, 3P, ROB…) #8A8A8A → #BEBEBE; «F · 25 min» #C6C6C6; números de la franja 15 px en blanco; ceros #727272 (antes los tapaba una regla vieja con !important). Tabla: filas alternadas y texto 13 px. |
| v189 (oficial, 2026-12-22) | Etiquetas chicas en tipo oración (t110 punto 1): Analizador de rendimiento, Estadística, Marca a superar, Período, Lugar y rival, Últ. 5/Temporada, Racha actual/Mejor racha, Promedios e Historial (14 px), «Revisados recientemente», y en la previa Serie de la temporada, filas de Cara a cara y «de descanso»; «La clave» del Resumen. Quedan en mayúsculas a propósito: nombres en Bebas (Líderes, Destacados, previa), títulos en Bebas (Jornada NBA, La liga hoy, Cara a cara, Descanso), marca, chips (TRIPLE-DOBLE), estados (MAÑANA, EN VIVO) y encabezados de tabla. Solo CSS y textos fijos. |
| v190 (oficial, 2026-12-22) | Menos puntos medios «A · B · C» (t110 punto 2): sigla del equipo destacada y lo secundario más tenue, separados por espacio (Destacados «LAL ganó 109-108 a IND», Líderes «LAL 24 PJ», Lesiones «TOR Tobillo hace 15 h», boxscore «C 21 min»); jugadas con «Nombre: 11 pts, 4/12 en tiros, 3 triples»; jornada «3 partidos hoy / anoche / el sáb 19 dic»; lema «Percentiles, partidos, análisis y lesiones»; resumen del partido en frases. Las imágenes para redes no se tocaron. Quedan «·» donde ayudan: hora y canal en las tarjetas (HOY · NBC), pie de página y el tiempo de cada jugada. |
| v191 (oficial, 2026-12-22) | Menos cajas iguales (t110 punto 3): en el celular, Historial de partidos y Promedios pasan de una caja por fila a una lista con líneas finas (en el computador la tabla no cambia); en la previa, Serie de la temporada, Descanso, Cara a cara, Últimos 5, Duelo por posición y Lesionados se separan con líneas finas. Siguen en caja la tarjeta del partido y la votación. Títulos «Últimos 5 partidos», «En casa», «De visita» y el selector «Últimos 10 partidos / Toda la temporada». Solo CSS y textos fijos. |
| v192 (oficial, 2026-12-22) | Cierre de t110 (sin cambios visibles): el botón «Instalar app» brilla 3 veces y para (antes, sin fin); los nombres de jugadores y equipos llevan translate=no para que el traductor del navegador no los cambie; el lector de pantalla avisa el marcador del partido abierto cuando cambia en vivo (región #mz-sr, no habla al abrir). No se hicieron, a propósito: filas como <button> (ya funcionan con teclado y cambiar la etiqueta arriesga el diseño) ni medidas fijas en las fotos (CLS ya es 0). Las demás animaciones tienen propósito (cargas, en vivo, jugada nueva) y ya respetan «reducir movimiento». |
| v193 (oficial, 2026-12-22) | % de votos en las tarjetas de Inicio (t109): en partidos por empezar, «Previa del partido» cambia a «El 62% apoya a TOR» o «Hinchas divididos 50-50» cuando hay 3 votos o más. Una sola consulta para todos los partidos del día (hasta 20), se reutiliza 60 s y se pinta al tiro en cada refresco de 30 s; al votar en la previa se actualiza la tarjeta. Partidos en vivo y terminados siguen mostrando al mejor anotador. Misma altura: sin saltos. |
| v194 (oficial, 2026-12-22) | Tarjetas de equipo en negro con brillo (opción C elegida por Camilo): Inicio (partidos), Destacados, Líderes y encabezados de Lesiones (canal y parte completo) pasan de fondo completo del color del equipo a negro #0B0B0B con un brillo suave del color junto al logo (color-mix; navegadores viejos ven negro liso). Marca de agua del logo más tenue. Las imágenes para redes siguen con ttBg (sin cambios). No se tocaron: cabecera del boxscore y de la previa, comparador ni bienvenida. |
| v195 (oficial, 2026-12-22) | Opción C también en la cabecera del boxscore y de la previa, el comparador (fichas de jugador y columnas) y la bienvenida «Carrera al MVP» (brillo al lado del logo). Ninguna se usa para imágenes de redes. Camilo pidió no publicar oficial hasta verlo en Vercel: v193+v194+v195 se publican juntas con su sí. |
| v196 (oficial, 2026-12-22) | Carrera al MVP en filas como Líderes (elegido por Camilo): un jugador por fila con ranking, foto recortada, nombre en Bebas (se achica solo si no cabe) y PTS/REB/AST grandes a la derecha, PTS en amarillo. Los populares de respaldo (si falla el índice) no cambian. Publicada en oficial junto con v193, v194 y v195. |
| v197 (oficial, 2026-12-22) | Cabecera del boxscore como la previa: logos de 40 px arriba del nombre en Bebas, marcador en Bebas 44 px (el que gana en blanco, el otro más tenue) y el estado en una píldora al centro. Equipos con color casi negro (Nets, Spurs) usan su segundo color para el brillo. |
| v198 (oficial, 2026-12-22) | «Inicio» devuelve la jornada: con una tarjeta de jugador abierta arriba, tocar Inicio pone la jornada y los marcadores de nuevo arriba (mzPlayerFirst(false)); la tarjeta queda más abajo, sin borrarse. Con un panel abierto (Líderes, etc.) Inicio lo cierra como antes. Nota: «Editar» solo cambia lo que ve esa persona y su imagen (se guarda en su teléfono); el sitio no escribe en ESPN/NBA ni en datos_nba.json. Pendiente opcional: esconder los botones de la tarjeta cuando se vuelve a la jornada. |
| v199 (oficial, 2026-12-22) | Celular: cuando la jornada está arriba (tras «Inicio»), los botones de la tarjeta (#util-btns y #header-bottom-row: Destacado, Descargar, Percentil, Logo, Editar, Enlace, Revisados recientemente) bajan dentro de #mz-card-tools encima de la tarjeta (mzCardTools en app.js, se recalcula al cambiar la clase del body y al girar). Con la tarjeta arriba o en bienvenida vuelven a la cabecera. Computador sin cambios. Probado: Editar, Descargar (PNG idéntico a v198), Enlace, Destacado, Recientes, cerrar ✕, CLS igual a v198, 0 errores. |
| nota (2026-12-23) | Carga lenta reportada tras publicar v197–v199: era la primera apertura después de actualizar (descarga la versión nueva). Servidor y ESPN rápidos; v199 igual de rápida que v196. Mejora opcional pendiente: en sw.js servir app.js?v= desde la copia del teléfono mientras la versión no cambie (ahorra ~0,5–0,8 s por apertura). |
| v200 (oficial, 2026-12-23) | **Carga más rápida:** sw.js sirve `app.js?v=vNNN` desde la copia del teléfono (conVersion, busca el enlace exacto) y lo guarda al instalar; con versión nueva el enlace cambia y se descarga. Probado: 3 recargas sin pedir app.js; al publicar otra versión llega sola; sin internet abre. **Control de versión:** `scripts/revisar-version.sh [base]` (4 lugares iguales y versión nueva si cambió el sitio), llamado al inicio de `cf-build.sh` y en `.github/workflows/revisar-version.yml` (push a prueba/main, compara con el commit anterior). Regla nueva: toda subida a prueba con cambios del sitio sube la versión. |
| v200 + vista previa (oficial, 2026-12-23) | Imagen al compartir un jugador (`og/generar.mjs`, se genera en la compilación de Cloudflare): fondo negro #0B0B0B con brillo radial del color del equipo detrás del jugador (como opción C) y escudo chico (220 px, opacidad 0,10) en la esquina superior derecha. Camilo eligió conservar el escudo. Solo se ve en oficial (Vercel no genera estas imágenes). Revisado: inicio, ?j= y ?cmp= responden bien a WhatsApp/X/Facebook. |
| v201 (oficial, 2026-12-23) | Imagen al compartir la portada (`og-manzana.png`, ahora `?v=3` en og:image y twitter:image): opción B «Fichas de la tarjeta», fondo negro puro, logo sin el cuadro azul, «La tarjeta de cualquier jugador» y 4 fichas con percentil de color (28 KB). Hecha con satori (script de simulación, no queda en el repo). |
| vista previa: tildes y equipo (oficial, 2026-12-23) | `og/generar.mjs`: el nombre del jugador sale con tildes desde datos_nba.json (ESPN los da sin tilde: Doncic → Dončić; 21 jugadores), con más aire sobre apellidos con tilde arriba; el índice `og/datos.json` guarda el equipo corto (Spurs, Lakers) y el worker lo usa en la descripción: «Victor Wembanyama (Spurs): …». Compilación completa probada: 530 imágenes, 0 fallas. |
| avisos: revisión (2026-12-23) | 3 teléfonos con avisos activos (contados con `/api/push/enviar` en modo `ensayo`, por páginas, sin enviar). Última vuelta del cron: 1 aviso enviado, 0 fallos, 0 caídas. Volver a contar en una semana. Anotado en el panel (t104). |
| v202 (oficial, 2026-12-23) | **Avisos más visibles.** A: franja `#mzpush-ask` en Inicio bajo los accesos rápidos («Avisos de Lakers y Celtics · 30 min antes y si hay lesiones», Activar / ✕), decidida al instante en un script de index.html (sin salto). B: ventana `#mzask` al cerrar el panel de Mis equipos con equipos elegidos («¿Te avisamos cuando jueguen?», Activar avisos / Ahora no). Solo si hay equipos, el navegador permite avisos y el permiso está sin decidir. Una sola vez: activar, «Ahora no», ✕ o tocar fuera guardan `mz_push_ask` y no vuelve a salir. Activa con el mismo `mzPushOn()` de Mis equipos. Probado (permiso simulado): sin equipos, ✕, Ahora no, activar desde franja y ventana (envía «suscribir»), permiso rechazado, ya concedido, bloqueado, 360 px; 0 errores. Salto de la jornada (~0,05) existía antes, no es de este cambio. |
| v203 (oficial, 2026-12-23) | **Sin salto por la cinta de Mis equipos.** Antes: la cinta salía al abrir y, si ninguno de tus equipos jugaba ese día, se iba al llegar ESPN (~0,6 s) y la jornada subía 62 px (CLS 0,05; pasaba casi todos los días a quien tiene equipos). Ahora: el script de index.html mira la jornada guardada en el teléfono (`mz_sb_c`, la misma que se pinta al instante, máx. 6 h) y deja visibles solo los equipos que juegan, o esconde la cinta si no juega ninguno. `mzFavPaint` solo cambia el alto de la cinta si la persona tocó algo hace < 2,5 s (otro día, sus equipos); si los datos llegan solos y no juega ninguno, quedan «Sin partido» y la próxima apertura ya sale bien. Probado: sin partido (CLS 0,0513 → 0), con partido, en vivo, 2 equipos, 360 px, cambio de día; avisos v202 repetidos; 0 errores. |
| v204 (oficial, 2026-12-23) | **Lesiones sin repetidos por Jr./II/III.** El canal escribe «Jimmy Butler» y ESPN «Jimmy Butler III»: salían dos filas. Nueva `mzJugKey()` (nombre sin Jr., Sr., II, III, IV, V) para juntar reportes en `mzChBuild`, el estado en el buscador, la lesión en la tarjeta y el conteo de figuras de baja; se muestra el reporte más reciente. Con datos reales: Todos 122 → 121, Butler y Robert Williams una sola vez cada uno; buscador sigue mostrando «En duda»; 0 errores. |
| v205 (oficial, 2026-12-23) | **Lesiones: más repetidos juntados.** `mzJugKey` ahora quita puntos y apóstrofos (PJ = P.J., TJ = T.J.); nueva `mzJugParecido` junta nombres con una letra distinta en el nombre de pila y mismo apellido, solo dentro del mismo equipo (Derek / Dereck Lively). Se muestra la grafía de ESPN (`nomOf`) y, si el reporte nuevo no trae parte del cuerpo, se conserva la del anterior. Datos reales: Todos 121 → 119; juntados Lively, Washington, McConnell, Butler, R. Williams (todos correctos); DAL «pierde» 50,3 → 35,8 pts (antes contaba dos veces a Washington y Lively). 14 casos de nombres probados (Jalen/Jaylin Williams, Amen/Ausar Thompson no se juntan). 0 errores. |
| revisión jornada 15 partidos (2026-12-23) | Antes de la jornada completa (30 equipos): bots de ayer en verde (resultados, previa, traspasos); vuelta de avisos de las 13:30 UTC sin errores; simulación con 14 partidos en vivo y 3 refrescos de marcador: 15 tarjetas, CLS 0, bloqueo 26 ms, cinta de Mis equipos «En vivo», boxscore abre; 0 errores. **Avisos:** Camilo publicará el video después de Navidad; recuento de dispositivos ~30 dic (panel t104). 24 dic sin partidos; 25 dic partidos de Navidad. |
| v206 (oficial, 2026-12-23) | **Marcadores más rápidos.** `mzLiveTick` cada 5 s decide: jornada cada 10 s con partidos en vivo y los marcadores a la vista (IntersectionObserver; ESPN renueva cada ~10 s, max-age 10), 30 s si está en otra parte, con el boxscore o un panel abierto; 30 s si un partido ya debió empezar (antes no se actualizaba hasta recargar); boxscore en vivo cada 15 s (antes 30); al volver a la página se pide al instante; sin pedidos con la página oculta; nunca dos pedidos de jornada a la vez. Si nada cambió (firma: estado, reloj, marcador, máximo anotador) no se rehacen las tarjetas. **Destello** amarillo/naranja 1,6 s en el marcador del equipo que anotó (`.mz-anota`; sin animación con «menos movimiento»). Probado con 15 partidos simulados: 40 s mirando = 5 pedidos, más abajo = 2, oculta = 0, al volver 5 ms, boxscore cada 15 s, por empezar cada 30 s, destello en el lado correcto, CLS 0,0003, 0 errores. Datos: ~9 MB/h mirando la jornada (24 KB por pedido). |
| v207 (oficial, 2026-12-23) | **Marcadores resistentes a fallas de ESPN.** Problema (existía antes, más probable con v206): si un pedido automático de la jornada fallaba (503) se borraban las 15 tarjetas y, como la respuesta vacía se leía como «no hay partidos», la actualización automática se detenía hasta recargar; un pedido colgado bloqueaba las actualizaciones. Ahora, solo en las actualizaciones automáticas: respuesta con error, vacía o fallida → se dejan las tarjetas que hay y se reintenta en 10 s; corte del pedido a los 8 s (15 s al abrir o cambiar de día). Probado: falla → 15 tarjetas, vuelve → 15, colgado 45 s → sigue actualizando; pruebas v206 repetidas iguales; CLS 0,0003 (antes 0,33 con la falla); 0 errores. El boxscore ya conservaba lo mostrado si fallaba. |
| v208 (oficial, 2026-12-23) | **Jornada pulida.** 1) Contador arriba: «8 en vivo · 2 finales · 5 por jugar» cuando hay partidos en vivo, o terminados y por jugar a la vez (si no, «15 partidos hoy»). 2) Sello «🔥 Final cerrado» (4.º cuarto, ≤5 min, diferencia ≤5) o «🔥 Tiempo extra», rectángulo centrado arriba de la tarjeta, a 8 px del marcador; las tarjetas en vivo tienen 20 px más arriba siempre (el sello aparece sin mover la página). 3) Etiqueta de en vivo y sello translúcidos (base oscura + color), mismo tamaño (152×24), letra y mayúsculas; punto rojo que late; con canal de TV se omite «EN VIVO» para que quepa en una línea («● Q4 0:42 · PRIME VIDEO»). 4) Partido de la noche: si el motivo nombra al jugador («I. Quickley anotó 40»), abajo dice «Estadísticas del partido» (no se repite). Probado: 15 partidos simulados en 390 y 360 px, solo 3 sellos correctos, marcadores cada 10 s, fallas de ESPN, datos reales del 22 dic; CLS ≤ 0,0006; 0 errores. |
| v209 (oficial, 2026-12-23) | **Franja fina de tus equipos.** La cinta dorada (solo la ★, decisión de v176) baja a la mitad de alto (18 px): tarjeta 193 → 176 px. **Arreglo de v208:** en tarjetas en vivo de tus equipos la franja quedaba 22 px bajo el borde y el sello 🔥 la tapaba; ahora la franja va pegada arriba y el sello debajo (a 8 px del marcador). Probado: favorito terminado (datos reales 22 dic), en vivo con y sin sello, por jugar, 390 y 360 px; CLS 0,0003; 0 errores. |

Antes de v156 (contexto): v143–v155 trajeron Jornada compacta (luego quitada en v144), enlace directo a jugador `?j=`, Analizador con botones de estadísticas, períodos y filtro Casa/Visita, esqueletos de carga, accesibilidad y buscador tolerante a errores de tipeo. La Fase 6 sumó la vista previa al compartir.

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
- **t101: por confirmar.** No aparece en el repo ni en los commits; vive en el panel de tareas (artefacto «admin», colecciones `tareas`, `gastos`, `metricas`; el slug está en el repo privado de los bots). Una sesión nueva debe leerlo con `db_get` (`tareas/t101`) antes de actuar, y preguntarle a Camilo si hay duda. Lo mismo vale para cualquier otro `tNN`.
- Tarjetas de «Destacados»: la foto PNG del jugador la manda Camilo; datos de ESPN y NBA.com (skill `manzana-nba-destacado`).
- Antes de monetizar: revisar el uso de logos/fotos de ESPN/NBA y las fuentes de datos.
- Emojis animados de Telegram Premium: no por ahora.
- Última línea de trabajo (v173 a v176): pulido de la ficha de equipo y de la cinta de favoritos. Si Camilo no dice otra cosa, el sitio está estable en v176.

---

## 7. Avisos de equipos favoritos (en producción desde 2026-12-21)

Idea del panel («avisos de equipos favoritos cuando la app de Android esté lista»), adelantada por pedido de Camilo. Plan en 5 fases:

1. **Sitio** (hecha, v177 en prueba): `app.js` bloque «AVISOS DE TUS EQUIPOS» (cerca de `mzFavOpen`). Pide permiso, se suscribe con la llave pública VAPID y manda `{sub, equipos}` al servicio. Cada cambio de favoritos se re-sincroniza (pausa de 1,2 s). `sw.js` tiene los manejadores `push` y `notificationclick`.
2. **Servicio** (hecha, código listo, **aún no está en manzanabasket.com**): `worker/avisos.js`, enrutado desde `worker/og.js` en `/api/push/suscribir` y `/api/push/baja`. Guarda en Cloudflare KV `manzana-avisos` (binding `AVISOS`, id en `wrangler.jsonc`): clave `s:<sha256 del endpoint>`, valor con la suscripción y los equipos, y los equipos también en la metadata para listar por equipo. Valida origen (manzanabasket.com y la copia de Vercel), endpoints solo de servicios push reales, máx. 10 equipos y 4 KB.
3. **Avisos de lesión** (hecha, código listo y probado; **falta configurar secretos y pasar a oficial**):
   - `bot/avisos-lesiones.js` + `.github/workflows/avisos-lesiones.yml` (cada 10 min, solo corre desde `main`). Lee `lesiones.json` del repo de datos (el bot de la VM no se toca), toma las lesiones de las últimas 3 h con estado baja, dudoso, cuestionable o regreso (no «probable»), si un jugador tiene varias avisa solo la última, y busca su equipo en `datos_nba.json` (o en el campo `equipo`). Cada aviso se manda una sola vez (registro `estado/avisos-lesiones.json` en la caché de Actions). El **primer uso solo anota lo existente sin avisar**. Sin `ENVIO_TOKEN` no envía nada y reintenta luego. Ensayo: `node bot/avisos-lesiones.js --solo-ver` o el workflow manual (por defecto en ensayo).
   - `worker/push.js`: cifrado web push (RFC 8291) y firma VAPID con WebCrypto, sin librerías. `/api/push/enviar` en `worker/avisos.js`: exige `Authorization: Bearer ENVIO_TOKEN`, recorre KV por páginas de 20 (límite de llamadas por solicitud de Cloudflare; el script repite con `cursor`) y **borra las suscripciones que responden 404/410**.
   - **Secretos que Camilo debe crear** (valores en un archivo de la sesión, nunca en el chat ni el repo): en Cloudflare (Worker `manzana-nba` → Variables y secretos) `ENVIO_TOKEN` y `VAPID_PRIVADA` (JWK en JSON); en GitHub (Actions) `ENVIO_TOKEN`. La llave pública ya va en `app.js` y `worker/push.js` (`VAPID_PUBLICA`, deben coincidir). Si se pierde la privada, hay que generar otra pareja, cambiar ambas públicas y todos deben reactivar.
   - Probado con: descifrado con la librería de referencia `http_ece`, firma VAPID verificada con la llave pública, servidor simulado y KV simulado. **No probado con un teléfono real ni con FCM real**: la primera prueba real es activar avisos en un celular y lanzar el workflow manual.
4. **Aviso antes del partido** (hecha, código listo y probado; falta lo mismo que la fase 3: secretos y pasar a oficial): `bot/avisos-partidos.js` + `.github/workflows/avisos-partidos.yml` (cron `3-59/10`, solo desde `main`). Lee la agenda de ESPN (hoy y mañana en hora de Nueva York) y, para partidos en estado «pre» que empiezan en 35 min o menos, avisa a quienes siguen a cualquiera de los dos equipos: «Knicks en Cavaliers · empieza en 30 min (21:00 Chile)». Una sola vez por partido (registro `estado/avisos-partidos.json`); la etiqueta `partido-<id>` hace que quien sigue a ambos equipos reciba un solo aviso. `bot/avisos-comun.js` reúne lo compartido con los avisos de lesión (claves de equipo, registro, envío por páginas). Probado con la agenda real de ESPN y un servidor simulado (`AHORA=` fija la hora en pruebas). Pendiente real: ver cómo se porta con un teléfono; si ESPN retrasa un partido, el aviso ya enviado dice la hora original.
5. **Política de privacidad** (hecha el 2026-12-21, en `privacidad.html`, sección 3 «Avisos de tus equipos (opcional)»): explica qué se guarda, para qué, dónde y cómo borrarlo. Si el servicio cambia (por ejemplo, se guarda algo más), actualizarla antes de publicar.

Trampas de este tema:
- **La rama `prueba` (Vercel) no ejecuta el Worker.** La copia de prueba llama a `https://manzanabasket.com/api/push/...`, que solo existe cuando `main` lleve el Worker. Hasta entonces el botón mostrará «No se pudieron guardar tus equipos». El Worker nuevo es aditivo (no cambia nada del sitio actual), pero pasa a oficial solo con el sí de Camilo (la política ya está lista).
- **Llave privada VAPID:** se generó en la sesión y quedó solo en el scratchpad de esa sesión (se pierde). Antes de la fase 3 hay que decidir: generar otra pareja y cambiar `MZ_VAPID` en `app.js` (los dispositivos suscritos con la llave vieja deben volver a activar), y guardar la privada **solo** como secreto de Cloudflare. Nunca en el repo ni en el chat.
- En iPhone solo funciona con la página instalada en la pantalla de inicio; en el sitio se muestra esa ayuda.
- KV: listar por prefijo devuelve 1.000 claves por página; si crece mucho, paginar o pasar a D1.
- Namespace KV creado en la cuenta de Cloudflare de Camilo con el conector (`manzana-avisos`).

**Estado al cierre del 2026-12-21:** las 5 fases están en `main` y manzanabasket.com sirve la v177. Secretos creados por Camilo: `ENVIO_TOKEN` y `VAPID_PRIVADA` en Cloudflare, `ENVIO_TOKEN` en GitHub. **Prueba real hecha:** Camilo activó avisos desde la copia de Vercel en su Android y le llegó un aviso de prueba enviado con `/api/push/enviar` (título «Prueba de avisos», con el ícono de la app).
- Hay un dispositivo suscrito (el de Camilo, siguiendo Hornets, Pistons y Rockets). La suscripción tardó cerca de 1 minuto en verse en el listado de KV (consistencia eventual de Cloudflare): al probar, esperar un minuto.
- **Falta comprobar:** que el secreto `ENVIO_TOKEN` de GitHub esté bien (mirar la pestaña Actions: «Avisos de lesión…» y «Avisos «tu equipo juega pronto»» deben salir en verde; con el token mal fallan con «El servicio rechazó el token»); el primer aviso de lesión y de partido reales. **Ya probado:** al tocar el aviso abre la página (Android) y el iPhone con la página instalada recibe el aviso (2026-12-21). Falta confirmar `ENVIO_TOKEN` de GitHub con un aviso real.
- Para mandar una prueba a mano: `POST https://manzanabasket.com/api/push/enviar` con `Authorization: Bearer <ENVIO_TOKEN>` y `{"equipo","titulo","texto","ensayo":true}` (con `ensayo` solo cuenta destinos y no envía).
- Tareas del panel: anotar este trabajo y cerrar la idea de avisos cuando Camilo confirme (el panel no se puede leer desde el repo).
- Hora local en avisos de partido (v180): `bot/avisos-partidos.js` manda `inicio`, `worker/avisos.js` lo valida (ISO UTC) y `sw.js` lo muestra en la zona del teléfono. Los avisos de lesión dicen el día («domingo», «lunes») según el canal (hora de Chile/EE. UU.): para otras zonas el día puede correrse; pendiente si confunde.

### Cambio 2026-12-21 (tarde): el chequeo automático pasa al Worker de Cloudflare
- **Problema:** los workflows de GitHub programados cada 10 min **nunca corrieron** (solo la ejecución manual de las 11:29 UTC). GitHub atrasa mucho los horarios de este repo (el de traspasos, cada 30 min, corre cada varias horas). Se perdió el aviso real de Wembanyama (baja, 17:53 UTC).
- **Solución:** `worker/cron.js`, ejecutado por el reloj de Cloudflare (`triggers.crons` `*/5 * * * *` en `wrangler.jsonc`, `scheduled()` en `worker/og.js`). Hace lo mismo que los scripts de `bot/`: lesiones de las últimas 3 h (baja, duda, regreso; la última por jugador; máx. 10 por vuelta) y partidos en estado «pre» que empiezan en 31 min o menos. Una sola lectura de la lista de dispositivos por vuelta; un dispositivo que sigue a los dos equipos recibe un solo aviso, con el título de su equipo. Máx. 40 envíos por vuelta (límite de llamadas del plan gratis): lo que no alcanza sale en la vuelta siguiente.
- **KV:** `cfg:vistos-les`, `cfg:vistos-par` (lo ya avisado), `cfg:mapa` (jugador → equipo, se rehace cada 12 h desde `datos_nba.json`; leer los 530 KB cuesta ~4 ms de CPU, por eso no se hace en cada vuelta), `cfg:ultimo` (resultado de la última vuelta con avisos o errores, y un latido cada ~30 min).
- **Diagnóstico** (con `Authorization: Bearer ENVIO_TOKEN`, método POST): `/api/push/ultimo` (última vuelta) y `/api/push/revisar` (ensayo: dice qué avisaría ahora, sin enviar ni anotar).
- Los workflows `avisos-lesiones.yml` y `avisos-partidos.yml` quedan **sin horario** (solo ensayo manual), para no avisar dos veces. El secreto `ENVIO_TOKEN` de GitHub ya no es necesario para los avisos automáticos.
- La rama `prueba` (Vercel) no ejecuta el Worker: esto solo funciona en oficial. Probado con 16 comprobaciones usando los datos reales del día (Wembanyama le llega a quien sigue a los Spurs) y con `wrangler deploy --dry-run` (configuración válida).
- **Verificado en oficial (2026-12-21):** el reloj tardó ~9 min en activarse tras publicar (despliegue 18:41 UTC, primera vuelta 18:50). 18:50: 10 lesiones, 1 envío; 18:55: 4 lesiones, 4 envíos (tanda donde entró Wembanyama); 19:00: latido sin novedades, sin errores. Tras publicar un cambio de horario, esperar hasta 15 min antes de dudar. Confirmado en teléfonos: lesiones (Wembanyama, Vassell) en Android e iPhone; partidos (Heat 9:30 p.m., Spurs 10:00 p.m. Chile) llegaron 30 min antes con la hora local.
- **App de Android y avisos (2026-12-22, versión 1.1, versionCode 2):** la app es un envoltorio de la página (Trusted Web Activity), así que el botón «🔔 Avisos» ya aparece solo. Para que funcione en Android 13 o más se agregó en `android/`: permiso `POST_NOTIFICATIONS`, la pantalla `NotificationPermissionRequestActivity` (pide el permiso a nombre de la app) y el ícono blanco `res/drawable/ic_aviso.xml` (manzana con pelota) como `SMALL_ICON` de `DelegationService`. Los avisos salen con el nombre «Manzana NBA», no de Chrome. Compilado sin errores (APK de prueba, manifiesto revisado). **No probado en un teléfono:** no hay emulador aquí y la prueba real necesita la versión firmada con la llave de la app (t03) e instalada desde Google Play (t06, aún sin cuenta). Firmar: `KS_FILE` y `KS_PW` (ver `android/app/build.gradle`), nunca en el repo. Iba a quedar en `prueba` hasta crear la cuenta de Google Play, pero pasó a `main` junto con la v182 (Camilo lo aprobó; no cambia la página).
- **Video para el canal (t105, hecha 2026-12-22):** 42 s, ejemplo Spurs, muestra aviso de lesión y de partido; lo publicó Camilo. Para regrabar con Playwright: la grabación siempre sale al tamaño de la ventana (390×844) aunque se pida otro tamaño o más resolución, y lo que sobra queda gris. Grabar a 390×844 y ampliar con ffmpeg (recortar 390:844 y escalar con lanczos a 1080×2338).
- **Skills de diseño (2026-12-22):** instaladas `frontend-design` y `web-design-guidelines` en `.claude/skills/` (solo texto, sin scripts; `skills-lock.json` guarda la versión). No cambian el sitio.

**Ojo al publicar:** Cloudflare (Workers Builds) **no publica** si el último commit de `main` dice `[skip ci]`. Si se sube a main un commit de código seguido de uno de ESTADO con `[skip ci]`, la versión no sale. Los commits que van a main deben terminar en uno sin `[skip ci]` (esa marca solo para notas que se suben después de publicar; ojo: basta con que el texto aparezca en el mensaje).
