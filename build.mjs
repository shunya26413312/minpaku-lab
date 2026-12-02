import { build } from 'esbuild';
import fs from 'fs';
// ツール本体 → dist/app.html（/app で配信）
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', outfile: 'dist/app.js', target: 'es2020', legalComments: 'none' });
const js = fs.readFileSync('dist/app.js', 'utf8').replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/index.template.html', 'utf8').replace('<script>/*APP*/</script>', () => '<script>' + js + '</script>');
fs.writeFileSync('dist/app.html', html);
fs.rmSync('dist/app.js');
// ランディングページ → dist/index.html（/ で配信）
fs.copyFileSync('src/landing.html', 'dist/index.html');
// 申し込みフォームの受け口 → api/request.mjs（依存込みで1ファイルにまとめ、Vercel でのインストールを不要にする）
await build({ entryPoints: ['api-src/request.js'], bundle: true, platform: 'node', format: 'esm', target: 'node20', outfile: 'api/request.mjs', legalComments: 'none',
  banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" } });
console.log('built app', (html.length / 1024).toFixed(0) + 'KB');
