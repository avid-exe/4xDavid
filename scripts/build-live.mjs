import {publicUrls} from './check-site.mjs';
import {designs} from './designs.mjs';
import {previews} from './previews.mjs';
import {cp,mkdir,rm,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
const output=path.resolve('dist');
if(path.dirname(output)!==process.cwd()||path.basename(output)!=='dist')throw new Error('Invalid build output path');
await rm(output,{recursive:true,force:true});
await mkdir('dist',{recursive:true});
await cp('live-site','dist',{recursive:true});
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...publicUrls.map(url => '  <url><loc>' + url + '</loc></url>'),
  '</urlset>', ''
].join('\n');
await writeFile(path.join(output,'sitemap.xml'), sitemap);
const inventory = await designs(output);
await writeFile(path.join(output,'designs.json'), JSON.stringify(inventory));
await previews(output, inventory);
const routes = publicUrls.map(url => new URL(url).pathname);
const worker = (await readFile('scripts/offline-worker.js', 'utf8'))
  .replace('__BUILD__', process.env.VERCEL_GIT_COMMIT_SHA || Date.now())
  .replace('__PAGES__', JSON.stringify(routes));
await writeFile(path.join(output,'sw.js'), worker);
console.log('Built David portfolio in dist/');
