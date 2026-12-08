// Servidor de pruebas: sirve la carpeta del proyecto y guarda capturas (POST /save?name=x.png con un data URL).
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), port = +process.argv[2] || 8124;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST' && u.pathname === '/save') {
    const name = path.basename(u.searchParams.get('name') || 'captura.png'); let b = '';
    q.on('data', d => b += d); q.on('end', () => { fs.writeFileSync(path.join(root, 'capturas', name), Buffer.from(b.replace(/^data:image\/\w+;base64,/, ''), 'base64')); r.end('ok'); });
    return;
  }
  let p = path.normalize(path.join(root, decodeURIComponent(u.pathname)));
  if (!p.startsWith(root)) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(d); });
}).listen(port, '127.0.0.1', () => console.log('listo en ' + port));
