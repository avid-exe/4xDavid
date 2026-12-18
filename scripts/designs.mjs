import {readdir} from 'node:fs/promises';
import path from 'node:path';

const categories = ['dd-tech', 'photography', 'freestyle'];
export async function designs(root) {
  const groups = await Promise.all(categories.map(async category => {
    const folder = 'media/design/' + category;
    const files = await readdir(path.join(root, folder), {withFileTypes:true});
    return files.filter(f => f.isFile() && /\.(png|jpe?g|webp)$/i.test(f.name))
      .map(f => f.name).sort((a,b) => a.localeCompare(b,'en',{numeric:true}))
      .map(name => folder + '/' + encodeURIComponent(name));
  }));
  return groups.flat();
}
