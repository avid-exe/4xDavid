import {readFile} from 'node:fs/promises';
const report = JSON.parse(await readFile(process.argv[2], 'utf8'));
if (report.runtimeError) throw new Error(report.runtimeError.message);
console.log('### ' + new URL(report.finalDisplayedUrl || report.finalUrl).pathname);
for (const key of ['performance','accessibility','best-practices','seo']) {
  const {title,score} = report.categories[key];
  console.log('- ' + title + ' ' + Math.round(score * 100) + '/100');
}
if (report.categories.performance.score < 0.5) process.exitCode = 1;
