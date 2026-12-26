// Servidor con señal lenta: latencia fija + ancho de banda limitado
const http = require('http'), fs = require('fs'), path = require('path');
const [, , dir, port, lat = '300', kbps = '1600'] = process.argv;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dir, p);
  setTimeout(() => {
    fs.readFile(f, (e, b) => { const gz = e ? 0 : require('zlib').gzipSync(b).length;
      if (e) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      const ms = (gz * 8) / (+kbps); // ms a kbps
      setTimeout(() => res.end(b), ms);
    });
  }, +lat);
}).listen(+port);
