# Ficha de Google Play · Manzana NBA (preparada 2026-12-26)

Todo lo que pide Play Console para publicar la app, listo para copiar. La app es un envoltorio de manzanabasket.com
(Trusted Web Activity): **cada versión nueva de la página llega sola a la app**, no hace falta subir otra app por eso.

## Textos

**Nombre de la app** (máx. 30): `Manzana NBA`

**Descripción breve** (máx. 80):
```
Estadísticas NBA en español: partidos en vivo, jugadores, lesiones y líderes.
```

**Descripción completa** (máx. 4000):
```
Manzana NBA es la forma más rápida de seguir la NBA en español: marcadores en vivo, la tarjeta de cada jugador con sus percentiles y el reporte de lesiones al día.

🏀 PARTIDOS
• Marcadores del día y la jornada completa.
• Jugada a jugada en vivo en la cancha: cada tiro donde se lanzó. Pausa, retrocede y vuelve al vivo.
• Partidos terminados: mira la repetición completa.
• Box score con todas las estadísticas y «La noche en corto», lo mejor de anoche en tarjetas.

📊 JUGADORES
• Tarjeta de cada jugador con sus percentiles frente a toda la liga, en 4 colores: rojo, naranja, amarillo y verde.
• «La clave»: el dato que más explica su temporada, con sus últimos 10 partidos.
• Su próximo rival y cómo defiende a su posición.
• «Anoche»: su último partido, con imagen lista para compartir en redes.
• Analizador, comparador cara a cara y jugadores en racha.

🩹 LESIONES
• Reporte de lesiones por equipo, actualizado todo el día.
• «Sin él»: cómo le va a su equipo cuando una figura no juega.

🏆 LÍDERES Y POSICIONES
• Líderes de la temporada, tabla del Este y del Oeste, calientes y fríos.

🔔 AVISOS DE TUS EQUIPOS (opcional)
• Elige tus equipos favoritos y recibe un aviso cuando hay una lesión o están por jugar.

Sin cuentas, sin publicidad y sin pedirte datos personales. Solo análisis y estadísticas.

Manzana NBA es una app de aficionados, independiente y no oficial. No está afiliada, patrocinada ni aprobada por la NBA ni por sus equipos. Los datos provienen de fuentes públicas de estadísticas.

Web: manzanabasket.com · X e Instagram: @manzanaNBA
```

## Imágenes (en esta carpeta)
- Ícono 512×512: `../../icon-512.png` (el mismo de la web).
- Gráfico de funciones 1024×500: `portada-1024x500.png`.
- Capturas de teléfono 1080×1920 (sirven de 2 a 8): `capturas/` — Inicio, La noche en corto, partido en vivo, jugador, La clave, Lesiones, Líderes. Hechas con la v230 real.

## Datos de la ficha
- **Categoría:** Deportes. **Etiquetas:** Baloncesto, Estadísticas deportivas.
- **Correo de contacto:** el de la cuenta de desarrollador (no va en este archivo: el repo es público).
- **Sitio web:** https://manzanabasket.com
- **Política de privacidad:** https://manzanabasket.com/privacidad.html
- **Anuncios:** No contiene anuncios.
- **Público objetivo:** 13 años o más (no está dirigida a niños).
- **Clasificación de contenido (cuestionario IARC):** sin violencia, sin apuestas ni simulación de apuestas, sin compras, sin contenido generado por usuarios visible para otros (la votación solo muestra porcentajes). Resultado esperado: «Apto para todos» / PEGI 3.
- **App de noticias:** No (es de estadísticas).

## Seguridad de los datos (cuestionario)
- ¿Recopila o comparte datos? **Sí, recopila; no comparte.**
- Tipo: **Identificadores del dispositivo u otros IDs** → la dirección de aviso (solo si activas avisos) y el código al azar del voto.
  Finalidad: **Funcionalidad de la app**. Es **opcional** (el usuario lo elige). No se vende ni se usa para publicidad.
- **Actividad en la app** → no (Cloudflare Web Analytics es agregado, sin cookies ni identificadores).
- ¿Datos cifrados en tránsito? **Sí** (HTTPS).
- ¿Se pueden borrar? **Sí**: «Desactivar avisos» borra la dirección y los equipos.
- Sin cuentas: no aplica «borrar cuenta».

## Permisos de la app
- `INTERNET`.
- `POST_NOTIFICATIONS` (Android 13+): solo se pide cuando la persona toca «Activar avisos».
  Ojo: la política de privacidad dice «la app no solicita permisos especiales». Conviene agregar «salvo el permiso de
  notificaciones, si activas los avisos» antes de enviar la app a revisión.

## Pasos (Camilo)
1. Crear la cuenta en https://play.google.com/console (25 USD, una vez; verificar identidad).
2. Recuperar la llave de la app (`.jks` y su contraseña, tarea t03) — sin ella no se puede firmar.
3. Generar el paquete firmado `.aab` de la versión 1.1 (versionCode 2) con la llave (lo hago yo cuando tengas la llave en un lugar seguro, nunca por el chat).
4. Crear la app en Play Console → subir el `.aab` en «Prueba interna» → instalarla en tu teléfono y probar los avisos.
5. Llenar la ficha con este archivo y enviar a revisión para producción.

## Riesgo a revisar
Google Play revisa marcas registradas: «NBA» en el nombre y los logos de equipos en las capturas pueden hacer que la rechacen
por propiedad intelectual. Por eso la descripción dice que es una app de aficionados, independiente y no oficial. Si la rechazan,
las salidas son cambiar el nombre visible en la tienda (por ejemplo «Manzana: estadísticas de básquet») y usar capturas sin logos.
