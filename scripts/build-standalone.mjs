// Builds a single self-contained HTML file of the DXF viewer (used by the Windows .exe and for offline use).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../src/dxf/' + p, import.meta.url), 'utf8');
const local = process.argv.includes('--local');
const csp = `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; ${local ? "connect-src 'self';" : ''} base-uri 'none'; form-action 'none'`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>Free DXF Opener</title>
<style>html,body{margin:0;height:100%;background:#fff}body{padding:10px;box-sizing:border-box}.dxfapp{height:calc(100vh - 20px)!important;max-height:none!important}</style></head>
<body>${read('app.html')}
<script>${local ? 'window.DXF_LOCAL=true;' : ''}</script>
<script>${read('parser.js')}</script>
<script>${read('viewer.js')}</script>
</body></html>`;
const out = process.argv.find((a) => a.endsWith('.html')) || 'exe/dxf-viewer.html';
mkdirSync(new URL('../' + out.split('/').slice(0, -1).join('/'), import.meta.url), { recursive: true });
writeFileSync(new URL('../' + out, import.meta.url), html);
console.log(out, html.length, 'bytes');
