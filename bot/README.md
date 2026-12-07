# Bot de tweets diarios · @manzanaNBA

Cada día a las 8:17 a. m. (Bogotá/Nueva York) el workflow `.github/workflows/tweet-resultados.yml`:

1. Lee los partidos terminados de la jornada anterior (API de ESPN, la misma de manzanabasket.com).
2. Genera la tarjeta 1080×1350 «Resultados NBA» con el estilo de Manzana NBA (hasta 10 partidos por imagen).
3. Sube la imagen a Typefully y publica el post en X con los marcadores y el máximo anotador de la noche.

Si no hubo partidos, no publica nada.

## Configuración (una sola vez)

1. En Typefully: **Settings → API** → crea una API key (con permiso de publicar).
2. En GitHub, repo `manzana-nba-sitio`: **Settings → Secrets and variables → Actions**
   - Secret `TYPEFULLY_API_KEY` = la clave.
   - (Opcional) Variable `TWEET_MODO` = `publicar` (por defecto), `cola` o `borrador`.
3. Prueba: **Actions → Tweet diario de resultados NBA → Run workflow** con modo `borrador` y revisa el borrador en Typefully.

## Probar en local (sin publicar)

```
npm install --no-save playwright && npx playwright install chromium
node bot/tweet-resultados.js --solo-imagen            # jornada de ayer
FECHA=2026-12-06 node bot/tweet-resultados.js --solo-imagen
```

La imagen y el texto quedan en `salida/`.
