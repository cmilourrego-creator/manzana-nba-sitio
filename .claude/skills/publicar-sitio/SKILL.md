---
name: publicar-sitio
description: Cómo cambiar y publicar el sitio manzanabasket.com (repo manzana-nba-sitio): subir la versión, probar con navegador, pedir aprobación y publicar a main. Úsala cuando haya que modificar index.html, sw.js o cualquier archivo del sitio.
---

# Publicar el sitio

El sitio es `index.html` (HTML y CSS) + `app.js` (todo el código JavaScript) + `tailwind.css`, `sw.js`, `_headers`, `cf-build.sh`. Se publica solo en Cloudflare cuando se sube a `main`; la copia de Vercel (`manzana-nba-sitio.vercel.app`) se redespliega desde `main`. Desde el sandbox no se alcanza manzanabasket.com; probar en local o en la copia de Vercel.

## Pasos
1. `git fetch origin main` y trabajar sobre `origin/main` (la `main` local suele estar vieja).
2. Hacer el cambio. Si cambia lo que ve la gente, **subir la versión en todos estos sitios, que deben coincidir**: `const VERSION = 'vNNN'` en `sw.js` (línea ~11), la etiqueta `<span id="app-ver">vNNN</span>` en `index.html` y las dos referencias `app.js?v=vNNN` en `index.html` (el `preload` del `<head>` y el `<script src>`). Comprobar: `grep -o 'v[0-9]\{3\}' sw.js index.html | sort | uniq -c`. Si se agrega un archivo nuevo al sitio, sumarlo también a `cf-build.sh`.
3. Probar con Playwright (Chromium ya instalado): sin errores de consola, sin saltos de diseño (CLS), y en móvil. Servidor local: `python3 -m http.server` en la carpeta del sitio (si se cae, reiniciarlo con `nohup`).
4. Mostrar al usuario lo que cambia (captura o descripción) y pedir un **sí/no preciso**.
5. Solo con su sí: confirmar `git merge-base --is-ancestor origin/main HEAD` y `git push origin HEAD:main`. Nunca force-push.
6. Anotar la tarea en el panel (ver skill `reglas-manzana`).

## Cuidados
- No agregar fuentes ni librerías pesadas: la velocidad móvil importa (PageSpeed móvil ~82).
- No tocar `_headers`, `cf-build.sh` ni el service worker sin necesidad.
- Datos: `datos_nba.json` y `lesiones.json` los escriben scripts de la VM, no se editan a mano.
- ESPN (`site.api.espn.com`) se puede usar desde el sandbox para pruebas con datos reales.
- Cero picks/apuestas en el sitio.
