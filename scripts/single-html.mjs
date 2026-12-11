import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const htmlPath = path.join(distDir, 'index.html');
let html = readFileSync(htmlPath, 'utf8');

const assetHrefs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
if (assetHrefs.length === 0) {
  throw new Error('dist/index.html has no /assets files. Run npm run build first.');
}

let css = '';
let js = '';
for (const href of assetHrefs) {
  const file = path.join(distDir, href.slice(1));
  const body = readFileSync(file, 'utf8');
  if (href.endsWith('.css')) css += `${body}\n`;
  else if (href.endsWith('.js')) js += `${body}\n`;
  else throw new Error(`Cannot inline unexpected asset ${href}`);
}

html = html.replace(/\s*<script type="module"[^>]*src="\/assets\/[^"]+"><\/script>/g, '');
html = html.replace(/\s*<link rel="stylesheet"[^>]*href="\/assets\/[^"]+">/g, '');

const style = `<style>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`;
const script = `<script>\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`;

if (!html.includes('</head>') || !html.includes('</body>')) {
  throw new Error('dist/index.html is missing head or body.');
}

html = html.replace(
  '<html lang="en">',
  '<html lang="en">\n  <!-- Guidepost in one file. Open it in a browser. Sample data stays in that browser. -->',
);
html = html.replace('</head>', () => `    ${style}\n  </head>`);
html = html.replace('</body>', () => `    ${script}\n  </body>`);

const out = path.join(root, 'guidepost.html');
writeFileSync(out, html);
console.log(`Wrote ${out} (${Buffer.byteLength(html)} bytes)`);
