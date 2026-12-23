---
name: publicar-sitio
description: Cómo cambiar y publicar el sitio manzanabasket.com (repo manzana-nba-sitio): subir la versión, probar con navegador, «publica prueba» (rama prueba → Vercel) y «publica oficial» (main → manzanabasket.com). Úsala cuando haya que modificar index.html, sw.js o cualquier archivo del sitio.
---

# Publicar el sitio

El sitio es `index.html` (HTML y CSS) + `app.js` (todo el código JavaScript) + `tailwind.css`, `sw.js`, `_headers`, `cf-build.sh`. Desde el sandbox no se alcanza manzanabasket.com; probar en local o en la copia de Vercel.

## Dos destinos (palabras del usuario)
- **«Publica prueba» = Vercel** (`manzana-nba-sitio.vercel.app`): subir a la rama **`prueba`**. Vercel tiene `prueba` como rama de producción. No toca manzanabasket.com. Se hace cuando el usuario lo pide, para que lo vea en su teléfono.
- **«Publica oficial» = manzanabasket.com** (Cloudflare): subir a **`main`**, solo con su **sí explícito** después de verlo en prueba. Lo oficial es siempre algo que ya pasó por prueba: `main` avanza hasta el commit de `prueba` (avance rápido, nunca force-push).
- `prueba` va siempre igual o por delante de `main`. Los bots de `bot/` corren desde `main` (GitHub Actions), así que lo que está solo en `prueba` no les afecta.

## Pasos
1. `git fetch origin main` y trabajar sobre `origin/main` (la `main` local suele estar vieja).
2. Hacer el cambio. Si cambia lo que ve la gente, **subir la versión en todos estos sitios, que deben coincidir**: `const VERSION = 'vNNN'` en `sw.js` (línea ~11), la etiqueta `<span id="app-ver">vNNN</span>` en `index.html` y las dos referencias `app.js?v=vNNN` en `index.html` (el `preload` del `<head>` y el `<script src>`). Comprobar con `bash scripts/revisar-version.sh origin/prueba` (revisa los 4 lugares y que la versión haya subido si cambió algún archivo del sitio; sale con error si no). **Cada subida a prueba que cambie archivos del sitio necesita versión nueva**: desde v200 el teléfono usa su copia de `app.js?v=vNNN` sin preguntar a la red, así que un cambio sin subir la versión no le llega. La misma revisión corre en `cf-build.sh` (Cloudflare no publica si no coincide) y en GitHub Actions («Revisar versión del sitio»). Si se agrega un archivo nuevo al sitio, sumarlo también a `cf-build.sh`.
3. Probar con Playwright (Chromium ya instalado): sin errores de consola, sin saltos de diseño (CLS), y en móvil. Servidor local: `python3 -m http.server` en la carpeta del sitio (si se cae, reiniciarlo con `nohup`).
4. Mostrar al usuario lo que cambia (captura o descripción).
5. **Publica prueba:** `git fetch origin prueba main`, confirmar `git merge-base --is-ancestor origin/prueba HEAD` y `git push origin HEAD:prueba`. Mandarle el enlace `https://manzana-nba-sitio.vercel.app` y la versión para que la vea.
6. **Publica oficial** (solo con su sí preciso): confirmar `git merge-base --is-ancestor origin/main origin/prueba` y `git push origin origin/prueba:main`. Nunca force-push.
7. Anotar la tarea en el panel (ver skill `reglas-manzana`).

## Cuidados
- No agregar fuentes ni librerías pesadas: la velocidad móvil importa (PageSpeed móvil ~82).
- No tocar `_headers`, `cf-build.sh` ni el service worker sin necesidad.
- Datos: `datos_nba.json` y `lesiones.json` los escriben scripts de la VM, no se editan a mano.
- ESPN (`site.api.espn.com`) se puede usar desde el sandbox para pruebas con datos reales.
- Cero picks/apuestas en el sitio.
