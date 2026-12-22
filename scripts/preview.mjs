import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import weather from '../api/weather.js';

const root = path.resolve('dist');
const mime = {html:'text/html; charset=utf-8', js:'text/javascript', css:'text/css', svg:'image/svg+xml',
  png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', woff2:'font/woff2',
  pdf:'application/pdf', json:'application/json', xml:'application/xml', wav:'audio/wav', mp3:'audio/mpeg'};
http.createServer(async (req,res) => {
  try {
    const route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (route === '/api/weather') return await weather(req,res);
    if (route === '/api/now-playing') return res.writeHead(200,{'Content-Type':'application/json'}).end('{}');
    const name = route === '/' ? '/index.html' : route + (path.extname(route) ? '' : '.html');
    const file = path.resolve(root, '.' + name);
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    const body = await readFile(file);
    res.writeHead(200, {'Content-Type':mime[path.extname(file).slice(1)] || 'application/octet-stream'}).end(body);
  } catch {
    const body = await readFile('dist/404.html').catch(() => 'Not found');
    res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'}).end(body);
  }
}).listen(4174,'127.0.0.1',()=>console.log('Preview at http://127.0.0.1:4174'));
