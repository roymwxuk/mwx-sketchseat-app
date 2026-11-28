// Local stand-in for nginx.conf: serves dist/ and proxies /restaurants/ to the API on localhost:8080.
// Usage: npm run build && npm run dev   (then open http://localhost:3000)
import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('dist');
const api = { host: '127.0.0.1', port: Number(process.env.API_PORT ?? 8080) };
const port = Number(process.env.PORT ?? 3000);
const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
    '.png': 'image/png', '.webp': 'image/webp'
};

createServer(async (req, res) => {
    if (req.url.startsWith('/restaurants/')) {
        const upstream = request({ ...api, path: req.url, method: req.method, headers: req.headers }, (r) => {
            res.writeHead(r.statusCode, r.headers);
            r.pipe(res);
        });
        upstream.on('error', () => { res.writeHead(502); res.end('API unavailable'); });
        req.pipe(upstream);
        return;
    }
    const pathname = req.url.split('?')[0];
    const path = normalize(join(root, pathname === '/' ? 'index.html' : pathname));
    if (!path.startsWith(root)) { res.writeHead(403); res.end(); return; }
    try {
        const body = await readFile(path);
        res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' });
        res.end(body);
    } catch {
        res.writeHead(404); res.end('Not found');
    }
}).listen(port, '127.0.0.1', () => console.log('UI on http://localhost:' + port));
