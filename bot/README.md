# Bots de X · @manzanaNBA

Dos workflows de GitHub Actions publican en X a través de Typefully (cuenta @manzanaNBA):

| Workflow | Hora (Chile) | Qué publica |
|---|---|---|
| `tweet-proyecciones.yml` | 18:00 | **Proyecciones de hoy**: cada partido con la hora de Chile y el jugador clave de cada equipo (proyección de puntos + rebotes y asistencias). Texto con los 5 máximos anotadores proyectados. |
| `tweet-resultados.yml` | 10:00 | Hilo: **Resultados NBA** de la noche (marcadores + máximo anotador) y, como respuestas, una tarjeta **Destacado** por partido con su mejor jugador (de 4 en 4, el máximo de imágenes por post en X). |

Si no hay partidos, no publican nada. Los horarios siguen el cambio de hora de Chile (verano/invierno) automáticamente; GitHub puede atrasar unos minutos las ejecuciones programadas.

- **Proyección de puntos** = promedio de temporada (`datos_nba.json`) × puntos que permite el rival / promedio de la liga (standings de ESPN). Se excluyen los jugadores reportados de **baja** en `lesiones.json` (últimas 36 h); los dudosos llevan «(duda)».
- **Destacados**: en cada partido se elige con el boxscore de ESPN (puntos + 1,2·rebotes + 1,5·asistencias + 2,5·robos/bloqueos + triples − pérdidas, con bonos por doble-doble, triple-doble, 40+ y victoria). La tarjeta es la misma de «Destacado» del sitio: título automático (TRIPLE-DOBLE, NOCHE DE 40+…), 3 cifras grandes, foto, logo y «Dato Manzana» con el percentil de la temporada.

## Configuración (una sola vez)

1. Typefully → **Settings → API** → crea una API key.
2. GitHub, repo `manzana-nba-sitio` → **Settings → Secrets and variables → Actions**:
   - Secret `TYPEFULLY_API_KEY`.
   - Variables opcionales: `TWEET_MODO` = `publicar` (por defecto) · `cola` · `borrador`; `DESTACADOS` = `por-juego` (por defecto, una tarjeta por partido), un número N (los N mejores de la noche) o `0` (ninguna).
3. Los workflows deben estar en `main` para que corran solos.
4. Prueba: **Actions → (workflow) → Run workflow** con modo `borrador` y revisa en Typefully.

## Probar en local (sin publicar)

```
npm install --no-save playwright && npx playwright install chromium
node bot/tweet-resultados.js --solo-imagen
node bot/tweet-proyecciones.js --solo-imagen
FECHA=2026-12-06 node bot/tweet-resultados.js --solo-imagen
```

Imágenes y textos quedan en `salida/`.
