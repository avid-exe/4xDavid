import sharp from 'sharp';
import path from 'node:path';
import {mkdir, readFile, writeFile} from 'node:fs/promises';

// Originals stay at their public URLs for zoom, downloads and shared links.
export async function previews(root, files) {
  const page = path.join(root, 'about.html');
  let html = await readFile(page, 'utf8');
  const sizes = new Map(files.map(file => [file, 640]));
  for (const [, file] of html.matchAll(/<img [^>]*src="\/(media\/(?:about\/(?:poster-|album-|game-|reading\/)|design\/)[^"]+)"/g)) {
    if (!sizes.has(file)) sizes.set(file, 420);
  }
  for (const [file, size] of sizes) {
    const source = path.join(root, decodeURIComponent(file));
    const target = path.join(root, 'preview', decodeURIComponent(file) + '.webp');
    await mkdir(path.dirname(target), {recursive:true});
    await sharp(source).rotate().resize(size, size, {fit:'inside', withoutEnlargement:true})
      .webp({quality:83, effort:3}).toFile(target);
    html = html.replaceAll('src="/' + file + '"', 'data-original="/' + file + '" src="/preview/' + file + '.webp"');
  }
  await writeFile(page, html);
  const app = path.join(root, 'js/app.js');
  const js = await readFile(app, 'utf8');
  await writeFile(app, js.replace('var usePreviews = false;', 'var usePreviews = true;'));
}
