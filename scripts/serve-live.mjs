import {spotify} from './spotify.mjs';
import weather from '../api/weather.js';
import {designs} from './designs.mjs';
import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve('live-site');
const types={'.mp3':'audio/mpeg','.wav':'audio/wav','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.mp4':'video/mp4','.pdf':'application/pdf'};
http.createServer(async(req,res)=>{try{
  const route=new URL(req.url,'http://localhost').pathname;
  if(route==='/api/weather') return await weather(req,res);
  if(route==='/api/now-playing'||route.startsWith('/spotify/'))return await spotify(req,res);
  let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(name==='/designs.json'){
  res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify(await designs(root)));
  return;
}
let file=path.resolve(root,'.'+name);if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403).end();return}const info=await stat(file).catch(()=>null);if(info?.isDirectory())file=path.join(file,'index.html');else if(!info&&!path.extname(file))file+='.html';const body=await readFile(file);res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');if(req.headers.range){const m=/bytes=(\d+)-(\d*)/.exec(req.headers.range);if(m){const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),body.length-1):body.length-1;res.writeHead(206,{'Content-Range':'bytes '+start+'-'+end+'/'+body.length,'Accept-Ranges':'bytes','Content-Length':end-start+1});res.end(body.subarray(start,end+1));return}}res.end(body)}catch{res.writeHead(404).end('Not found')}}).listen(4173,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:4173'));


