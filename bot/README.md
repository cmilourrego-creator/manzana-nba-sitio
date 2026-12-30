# Bots de X · @manzanaNBA y canal de Telegram

Dos workflows de GitHub Actions publican en X a través de Typefully (cuenta @manzanaNBA) y, si está configurado, también en el canal de Telegram [t.me/manzana_nba_reportinjury](https://t.me/manzana_nba_reportinjury). Un tercer workflow publica una encuesta semanal en Telegram. Todas las horas son de Chile.

| Workflow | Cuándo | Qué publica |
|---|---|---|
| `tweet-previa.yml` | **30 min antes del primer partido** | Hilo: tarjeta **Bajas clave de hoy** (bajas y dudosos importantes por partido, con la hora Chile) y, como respuesta, **Proyecciones de hoy**. |
| `tweet-resultados.yml` | **Apenas termina el último partido** de la jornada | Hilo: tarjeta **Resultados NBA** y, como respuestas, una tarjeta **Destacado** por partido (de 4 en 4). |

### En Telegram (para generar interacción)

| Cuándo | Qué publica en el canal |
|---|---|
| Previa (apenas se crea el hilo de X, entre 60 y 90 min antes del primer partido) | Tarjeta **Bajas clave** con el detalle (🔴 baja · 🟠 duda y la parte del cuerpo), tarjeta **Proyecciones** (silenciosa) y encuestas **🔮 ¿Quién gana?** de los partidos más atractivos (por récord; `TELEGRAM_ENCUESTAS`, 4 por defecto; solo la primera suena). |
| Resultados (junto con el hilo de X) | Tarjeta **Resultados**, álbum de **Destacados** (silencioso) y encuesta **🏆 ¿Quién fue el MVP de la noche?** (los destacados de cada partido, mínimo 4 opciones). El post de X invita a votar en el canal. |
| Lunes 13:13 (`telegram-semanal.yml`) | Encuesta semanal que rota: **👑 MVP de la temporada** · **🏆 ¿Quién será campeón?** · **🎯 Máximo anotador** · **🛡️ Mejor defensor** (top 10 con `datos_nba.json` y las posiciones de ESPN). |

Las tarjetas de resultados y proyecciones terminan con «🤖 Pregúntale al bot: /jugador, /totales, /destacados y /lesiones → @usuario» (el usuario sale solo del token con `getMe`), para llevar gente a los comandos del bot. Publicar no interfiere con los comandos del bot: solo se envían mensajes, no se leen.

Las encuestas de un canal siempre son anónimas. Si Telegram falla, lo de X ya quedó publicado y el job queda en rojo para avisar.

### Verificador de datos (privado, no publica nada)

`verificar-datos.yml` corre todos los días a las **10:37** (Chile, verano): compara los promedios y partidos jugados de la página (NBA.com, `datos_nba.json`) con ESPN para todos los jugadores que se comparan en los percentiles, revisa que los percentiles estén en orden y que los totales de ESPN cuadren. Si algo no cuadra, le escribe a Camilo por el **bot de Sugerencias** (ruta `/api/aviso-admin` del Worker, con `ENVIO_TOKEN`). Si todo está bien, no manda nada. A mano (Actions → *Verificador de datos* → *Run workflow*) manda el resumen siempre.

### Visitas, resumen diario y guardia (servidor de Cloudflare, `worker/visitas.js`)

- **Visitas:** la página (solo en manzanabasket.com) avisa a `/api/visita` una vez por sesión y qué secciones usa; se guarda en D1 (tablas `visitas`, `usos`, `errores`) con el número al azar del teléfono, sin IP.
- **Resumen diario:** ~10:40 (Chile) llega al chat del bot de Sugerencias: personas, visitas, nuevos, celular/app, países, lo más usado, suscriptores del canal y la comunidad (leídos de t.me) y errores.
- **Guardia:** cada 10 min revisa página, ESPN, datos de NBA.com, lesiones, el revisor de avisos y errores repetidos. Avisa una vez al mismo chat y otra cuando se arregla. Estado en KV `cfg:guardia` (lo lee la revisión de Claude cada 3 h).
- **A mano:** `POST /api/visitas-admin` con `ENVIO_TOKEN` (`?ver=1` muestra, `?enviar=1` envía, `?guardia=1` corre los chequeos).

### Cómo deciden la hora

- **Previa**: corre cada 15 min entre las 11:00 y la 01:00. Lee en ESPN la hora del primer partido; cuando falta ≤ 1 h para «primer partido − 30 min», crea el hilo programado en Typefully a esa hora. Si después ESPN cambia el horario, **reprograma** la publicación. Si el primer partido ya empezó, no publica.
- **Resultados**: corre cada 20 min entre las 22:00 y las 06:00 y publica cuando **todos** los partidos de la jornada terminaron (o fueron aplazados). Respaldo: entre las 9:00 y las 11:00 publica con los que hayan terminado.
- Antes de publicar revisan en Typefully si ya existe el post del día («Previa NBA AAAA-MM-DD», «Resultados NBA AAAA-MM-DD»), para no repetir.
- Las ejecuciones que no publican terminan en segundos (el repo es público: GitHub Actions no cobra minutos).

### Datos

- **Lesiones**: canal de Telegram de Manzana (`lesiones.json`, últimas 36 h; tiene prioridad) + reporte de lesiones de ESPN. Solo jugadores importantes (≥ 20 min por partido o reportados en el canal), máx. 3 por equipo. Rojo = baja, naranja = dudoso.
- **Proyección de puntos** = promedio de temporada (`datos_nba.json`) × puntos que permite el rival / promedio de la liga. No se proyecta a jugadores de baja; los dudosos llevan «(duda)».
- **Destacados**: en cada partido se elige con el boxscore de ESPN (puntos + 1,2·rebotes + 1,5·asistencias + 2,5·robos/bloqueos + triples − pérdidas, con bonos por doble-doble, triple-doble, 40+ y victoria). Misma tarjeta que «Destacado» del sitio.

## Configuración

- Secret `TYPEFULLY_API_KEY` (Typefully → Settings → API).
- Variables opcionales: `TWEET_MODO` = `publicar` (por defecto) · `cola` · `borrador`; `DESTACADOS` = `por-juego` (por defecto) · N · `0`.
- Prueba manual: **Actions → (workflow) → Run workflow** (por defecto en modo `borrador`; publica sin esperar la hora).

### Configurar Telegram (una vez)

1. En Telegram habla con **@BotFather** → `/newbot` → copia el token.
2. En el canal: **Administradores → Agregar administrador →** el bot, con permiso **Publicar mensajes**.
3. En GitHub: **Settings → Secrets and variables → Actions → New repository secret** `TELEGRAM_BOT_TOKEN` = el token.
4. Opcional (variables): `TELEGRAM_CANAL` (por defecto `@manzana_nba_reportinjury`) · `TELEGRAM_ENCUESTAS` (encuestas ¿Quién gana? por día, 0 a 10) · `TELEGRAM_PRUEBA` = id de un chat o canal de prueba: mientras exista, **todo** va ahí (también las ejecuciones manuales en modo `borrador`). Bórrala para publicar en el canal real.

Sin el secreto, los bots siguen publicando solo en X como antes.

## Probar en local (sin publicar)

```
npm install --no-save playwright && npx playwright install chromium
FORZAR=1 node bot/tweet-previa.js --solo-imagen
FORZAR=1 node bot/tweet-resultados.js --solo-imagen
node bot/tweet-previa.js --chequear        # solo dice si toca publicar
```

`node bot/telegram-semanal.js --solo-imagen` muestra la encuesta de la semana sin publicarla (`TIPO=mvp|campeon|anotador|defensor`).

`node bot/tweet-proyecciones.js --solo-imagen` genera solo la tarjeta de proyecciones. Imágenes y textos quedan en `salida/`.

### Grupo de la comunidad (t.me/manzana_nba_comunidad)

Además del canal, los bots publican en el grupo (variable `TELEGRAM_GRUPO`, por defecto `@manzana_nba_comunidad`;
el bot debe ser administrador del grupo):

- **Previa:** «🔮 Pronósticos de hoy» con los partidos y la hora de Chile, y una encuesta pública «¿Cuál será el partido de la noche?».
- **Resultados:** «🗣️ ¿Qué te pareció la noche?» con los marcadores y una pregunta para conversar.

Si el grupo falla (por ejemplo, el bot no es administrador), solo queda un aviso en el registro: el canal y X no se ven afectados.
