import { stat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { designs } from './designs.mjs';

const root = path.resolve('live-site');
const pages = ['index.html', 'about.html', 'resume.html', 'design.html', ...(await readdir('live-site/work'))
  .filter(name => name.endsWith('.html')).map(name => 'work/' + name)];
const files = new Set();
const missing = [];
async function verify(ref, from) {
  if (!ref || /^(?:[a-z]+:|#|\/\/)/i.test(ref)) return;
  const url = new URL(ref, 'http://localhost/' + from);
  let name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
  if (!path.extname(name)) name += '.html';
  if (files.has(name)) return;
  files.add(name);
  const info = await stat(path.join(root, name)).catch(() => null);
  if (!info?.isFile() || !info.size) missing.push(from + ' -> ' + name);
}
for (const page of pages) {
  const html = await readFile(path.join(root, page), 'utf8');
  for (const [,ref] of html.matchAll(/(?:src|href|srcset)="([^"]+)"/g)) await verify(ref, page);
}
for (const name of await readdir('live-site/css')) {
  const css = await readFile(path.join(root, 'css', name), 'utf8');
  for (const [,quoted,single,bare] of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/g)) {
    await verify(quoted ?? single ?? bare.trim(), 'css/' + name);
  }
}
const app = await readFile('live-site/js/app.js','utf8');
for (const [,ref] of app.matchAll(/['"]((?:media|icons)\/[^'"]+\.(?:webp|png|jpg|svg))['"]/g)) await verify(ref, 'index.html');
for (const [,ref] of app.matchAll(/import\(['"]([^'"]+)['"]\)/g)) await verify(ref, 'js/app.js');
const artwork = await designs(root);
for (const file of artwork) await verify(file,'index.html');
if (missing.length) throw new Error('Missing site files\n' + missing.join('\n'));
console.log('Checked ' + pages.length + ' pages, ' + files.size + ' local targets and ' + artwork.length + ' designs.');
