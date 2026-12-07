# Bots de X · @manzanaNBA

Dos workflows de GitHub Actions publican en X a través de Typefully (cuenta @manzanaNBA). Todas las horas son de Chile.

| Workflow | Cuándo | Qué publica |
|---|---|---|
| `tweet-previa.yml` | **30 min antes del primer partido** | Hilo: tarjeta **Bajas clave de hoy** (bajas y dudosos importantes por partido, con la hora Chile) y, como respuesta, **Proyecciones de hoy**. |
| `tweet-resultados.yml` | **Apenas termina el último partido** de la jornada | Hilo: tarjeta **Resultados NBA** y, como respuestas, una tarjeta **Destacado** por partido (de 4 en 4). |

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

## Probar en local (sin publicar)

```
npm install --no-save playwright && npx playwright install chromium
FORZAR=1 node bot/tweet-previa.js --solo-imagen
FORZAR=1 node bot/tweet-resultados.js --solo-imagen
node bot/tweet-previa.js --chequear        # solo dice si toca publicar
```

`node bot/tweet-proyecciones.js --solo-imagen` genera solo la tarjeta de proyecciones. Imágenes y textos quedan en `salida/`.
