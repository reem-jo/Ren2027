import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as esbuild from 'esbuild';

const demo = process.argv.includes('--demo'),
  serve = process.argv.includes('--serve');
const out = demo ? 'dist/demo' : 'dist/app';
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const built = await esbuild.build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: !serve,
  format: demo ? 'iife' : 'esm',
  target: 'es2022',
  jsx: 'automatic',
  outdir: 'out',
  write: false,
  define: { __DEMO__: String(demo), 'process.env.NODE_ENV': serve ? '"development"' : '"production"' },
  legalComments: 'none',
});
const text = (ext) => built.outputFiles.find((f) => f.path.endsWith(ext)).text;
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);
let html = await readFile('public/index.html', 'utf8');

if (demo) {
  // One self-contained file with invented data. It saves nothing and still cannot reach the network.
  const inline = [
    [/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\s*/g, ''],
    ["script-src 'self'", "script-src 'unsafe-inline'"],
    ["style-src 'self'", "style-src 'unsafe-inline'"],
    [/<link rel="stylesheet"[^>]*>/, `<style>${text('.css')}</style>`],
    [
      /<script type="module"[^>]*><\/script>/,
      `<script>${text('.js').replaceAll('</script', '<\\/script')}</script>`,
    ],
  ];
  for (const [from, to] of inline) {
    const before = html;
    html = html.replace(from, () => to);
    if (html === before) throw new Error(`index.html no longer matches ${from}`);
  }
  await writeFile(`${out}/ren-2027-demo.html`, html);
} else {
  const css = `app-${hash(text('.css'))}.css`,
    js = `app-${hash(text('.js'))}.js`;
  html = html.replace('%CSS%', css).replace('%JS%', js);
  const files = ['./', css, js, 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
  const sw = await readFile('public/sw.js', 'utf8');
  await Promise.all([
    writeFile(`${out}/${css}`, text('.css')),
    writeFile(`${out}/${js}`, text('.js')),
    writeFile(`${out}/index.html`, html),
    writeFile(
      `${out}/sw.js`,
      sw.replace('%VERSION%', hash(html + sw)).replace('%FILES%', JSON.stringify(files)),
    ),
    ...['manifest.webmanifest', 'icon-192.png', 'icon-512.png', '_headers'].map((f) =>
      cp(`public/${f}`, `${out}/${f}`),
    ),
  ]);
}
console.log(`built ${out}`);
if (serve) {
  const ctx = await esbuild.context({});
  const { port } = await ctx.serve({ servedir: out, host: '127.0.0.1', port: 8000 });
  console.log(`http://localhost:${port}  (run again after a change)`);
}
