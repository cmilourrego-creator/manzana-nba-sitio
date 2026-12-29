// Minifica cada <style> de un HTML con lightningcss (lo llama scripts/minificar.sh). Si un bloque falla, queda igual.
const fs = require('fs');
const { transform } = require('lightningcss');
const [, , entrada, salida] = process.argv;
let n = 0, antes = 0, despues = 0, fallos = 0;
const html = fs.readFileSync(entrada, 'utf8').replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (m, a, css, c) => {
  try {
    const t = transform({ filename: 'estilos.css', code: Buffer.from(css), minify: true }).code.toString();
    antes += css.length; despues += t.length; n++; return a + t + c;
  } catch (e) { fallos++; console.error('Bloque CSS sin comprimir:', String(e.message).slice(0, 160)); return m; }
});
fs.writeFileSync(salida, html);
console.log(`Minificar CSS: ${n} bloques, ${antes} → ${despues} bytes, ${fallos} sin comprimir`);
