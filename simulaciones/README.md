# Simulaciones (no son parte del sitio)

Scripts de Playwright para mostrar a Camilo cambios antes de hacerlos. Se corren con la página servida en localhost:8768.
- `sin-el/`: diseño aprobado en revisión de «Sin él» (Lesiones). `sinel.css` y `sinel-sim.js` son la base para el código final.
- `tarjeta/`: botón «Tarjeta», opciones A (barra) y C (aviso en Inicio).
- `minutos-defensa/`: tendencia de minutos y «Cómo defiende el rival a su posición» en la ficha del jugador (bajar.mjs + calcular.mjs arman defpos.json, ~9 KB).
- `vuelve-hoy/`: estado «Vuelve hoy» en Lesiones (ya en v212).
- `rival-proximo/`: paso 3 (fila «vs próximo rival» en Promedios) y 4 (barra del próximo partido arriba de la ficha, con «Previa»).
- `partes/`: partes del cuerpo mal traducidas en Lesiones («director» → cabeza, etc.). `v216.diff` = cambio de la página (sin publicar).
- `revisar/`: comando /revisar del bot de comandos (Telegram simulado con telethon falso: `sim_tg.py <carpeta con bot_comandos.py y revisar.py>`).
- `filtro-raros/`: detector de avisos raros del traductor (`probar.py lesiones.json`: cuántos retendría de las últimas 72 h; `sim_retener.py <carpeta del bot> <stubs>`: etapa 2, 11 casos).
- `jugador-destacados/`: enlace a la ficha en /jugador y /totales, y reintento de /destacados (`sim.py <carpeta del bot> AAAAMMDD`).
