import { stat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { designs } from './designs.mjs';

const root = path.resolve('live-site');
// Reject invalid UTF-8 and common double-encoded punctuation before publishing.
const decoder = new TextDecoder('utf-8', {fatal:true});
const broken = /[\u0080-\u009f\ufffd]|\u00c3[\u0080-\u00bf\u2014]|\u00c2[\u00a0-\u00bf]|\u00e2[\u20ac\u2020\u0153\u02c6\u20a6]|\u00f0\u0178|\u00ef\u00bb\u00bf/;
for (const file of await readdir(root, {recursive:true})) {
  if (!/\.(html|css|js|json|svg)$/i.test(file)) continue;
  const content = decoder.decode(await readFile(path.join(root,file)));
  const offset = content.search(broken);
  if (offset !== -1) throw new Error('Broken text encoding in ' + file + ' on line ' + content.slice(0,offset).split('\n').length);
}
const pages = ['index.html', 'about.html', 'resume.html', 'design.html', ...(await readdir('live-site/work'))
  .filter(name => name.endsWith('.html')).map(name => 'work/' + name)];
const files = new Set();
const missing = [];
async function verify(ref, from) {
  if (!ref || /^(?:[a-z]+:|\/\/)/i.test(ref)) return;
  const url = new URL(ref, 'http://localhost/' + from);
  let name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
  if (!path.extname(name)) name += '.html';
  if (url.hash && name.endsWith('.html')) {
    const target = await readFile(path.join(root,name),'utf8').catch(() => '');
    if (!target.includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"')) missing.push(from + ' -> ' + ref);
  }
  if (files.has(name)) return;
  files.add(name);
  const info = await stat(path.join(root, name)).catch(() => null);
  if (!info?.isFile() || !info.size) missing.push(from + ' -> ' + name);
}
export const publicUrls = [];
const origin = 'https://www.4xdavid.me';
for (const page of [...pages, '404.html']) {
  const html = await readFile(path.join(root, page), 'utf8');
  if (page !== 'work/volt.html' && page !== '404.html') {
    const url = origin + '/' + (page === 'index.html' ? '' : page.replace(/\.html$/, ''));
    if (!html.includes('<link rel="canonical" href="' + url + '">') ||
        !html.includes('<meta property="og:url" content="' + url + '">')) {
      throw new Error(page + ' should point to ' + url);
    }
    for (const key of ['title', 'description', 'image']) {
      const og = html.match(new RegExp('<meta property="og:' + key + '" content="([^"]+)">'))?.[1];
      if (!og || !html.includes('<meta name="twitter:' + key + '" content="' + og + '">')) {
        throw new Error(page + ' has missing or inconsistent sharing metadata for ' + key);
      }
      if (key === 'image') {
        const image = new URL(og);
        if (image.origin !== origin) throw new Error(page + ' needs a local preview image');
        await verify(image.pathname, page);
      }
    }
    publicUrls.push(url);
  }
  for (const [,ref] of html.matchAll(/(?:src|href|srcset)="([^"]+)"/g)) await verify(ref, page);
}
for (const name of await readdir('live-site/css')) {
  const css = await readFile(path.join(root, 'css', name), 'utf8');
  for (const [,quoted,single,bare] of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/g)) {
    await verify(quoted ?? single ?? bare.trim(), 'css/' + name);
  }
}
const app = await readFile('live-site/js/app.js','utf8');
for (const [,ref] of app.matchAll(/['"](\/?(?:media|icons)\/[^'"]+\.(?:webp|png|jpg|svg|mp3|wav)(?:\?[^'"]*)?)['"]/g)) await verify(ref, 'index.html');
for (const [,ref] of app.matchAll(/import\(['"]([^'"]+)['"]\)/g)) await verify(ref, 'js/app.js');
const artwork = await designs(root);
for (const file of artwork) await verify(file,'index.html');
if (missing.length) throw new Error('Missing site files\n' + missing.join('\n'));
console.log('Checked ' + pages.length + ' pages, ' + files.size + ' local targets and ' + artwork.length + ' designs.');
