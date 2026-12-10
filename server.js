'use strict';
// Small, dependency-free development server. Not a production backend.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = __dirname;
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.svg':'image/svg+xml', '.avif':'image/avif', '.csv':'text/csv; charset=utf-8' };
function createServer() {
  return http.createServer(async (req,res) => {
    try {
      if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405, {Allow:'GET, HEAD'}); return res.end(); }
      const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const filename = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      const relative = path.relative(root, filename);
      if (relative.startsWith('..') || path.isAbsolute(relative) || relative.split(/[\\/]/).some(part => part.startsWith('.')) || !types[path.extname(filename)]) { res.writeHead(404); return res.end('Not found'); }
      const data = await fs.readFile(filename);
      res.writeHead(200, {'Content-Type':types[path.extname(filename)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
}
if (require.main === module) createServer().listen(4173,'127.0.0.1',() => console.log('BMO: http://127.0.0.1:4173'));
module.exports = { createServer };
