import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';

const root = new URL('..', import.meta.url);
let md = await readFile(new URL('README.md', root), 'utf8');
for (const [path] of md.matchAll(/profile\/cards\/[\w-]+\.svg/g)) {
  const b64 = (await readFile(new URL(path, root))).toString('base64');
  md = md.replaceAll(`"${path}"`, `"data:image/svg+xml;base64,${b64}"`);
}
// force each theme regardless of the system setting
const column = (dark) => `<section style="background:${dark ? '#0d1117' : '#fff'};padding:24px"><div style="width:846px;margin:auto">${
  md.replace(/<source media="[^"]*" srcset="([^"]*)"><img src="[^"]*"/g, (m, d) => dark ? `<img src="${d}"` : m.replace(/<source[^>]*>/, ''))
}</div></section>`;
const html = `<!doctype html><meta charset="utf-8"><title>README preview</title><style>body{margin:0;min-width:894px}p{margin:0 0 16px}img{max-width:100%}</style>${column(false)}${column(true)}`;
await mkdir(new URL('profile/data/', root), { recursive: true });
await writeFile(new URL('profile/data/preview.html', root), html);
console.log('Wrote profile/data/preview.html');
if (process.argv.includes('--serve')) {
  createServer((_, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(html))
    .listen(4173, '127.0.0.1', () => console.log('Preview: http://localhost:4173'));
}
