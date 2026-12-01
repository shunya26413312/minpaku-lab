import { build } from 'esbuild';
import fs from 'fs';
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', outfile: 'dist/app.js', target: 'es2020', legalComments: 'none' });
const js = fs.readFileSync('dist/app.js', 'utf8').replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/index.template.html', 'utf8').replace('<script>/*APP*/</script>', () => '<script>' + js + '</script>');
fs.writeFileSync('dist/index.html', html);
console.log('built', (html.length / 1024).toFixed(0) + 'KB');
