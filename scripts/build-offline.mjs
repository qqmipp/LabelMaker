import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import * as esbuild from 'esbuild';

const rootDir = process.cwd();
const distAssetsDir = path.join(rootDir, 'dist', 'assets');
const outHtmlPath = path.join(rootDir, 'public', 'LabelMaker_1_3_1.html');

// 1. Run vite build so Tailwind v4 compiles and tree-shakes the exact stylesheet
execSync('npx vite build', { cwd: rootDir, stdio: 'inherit' });

const cssFiles = fs
  .readdirSync(distAssetsDir)
  .filter((f) => f.endsWith('.css'))
  .sort();

if (!cssFiles.length) {
  throw new Error('No compiled CSS found in dist/assets');
}

const cssContent = cssFiles
  .map((f) => fs.readFileSync(path.join(distAssetsDir, f), 'utf8'))
  .join('\n')
  .replace(/<\/style>/gi, '<\\/style>');

// 2. Bundle React + TypeScript app as a standalone IIFE (works directly on file:// with zero CORS)
const result = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome100', 'edge100', 'safari15'],
  jsx: 'automatic',
  write: false,
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  loader: {
    '.css': 'empty',
  },
});

const jsContent = result.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

// 3. Emit single-file zero-dependency offline HTML
const offlineHtml = `<!doctype html>
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>LabelMaker 1.3.1 – DYMO LabelManager 280 / 420P</title>
    <style>${cssContent}</style>
  </head>
  <body class="bg-slate-50 dark:bg-[#0E1116] text-slate-900 dark:text-slate-100 antialiased selection:bg-blue-500/25">
    <div id="root"></div>
    <script>${jsContent}</script>
  </body>
</html>
`;

fs.mkdirSync(path.dirname(outHtmlPath), { recursive: true });
fs.writeFileSync(outHtmlPath, offlineHtml, 'utf8');

const kb = (Buffer.byteLength(offlineHtml, 'utf8') / 1024).toFixed(1);
console.log(`Built self-contained offline HTML: public/LabelMaker_1_3_1.html (${kb} KB)`);
