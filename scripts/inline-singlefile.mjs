#!/usr/bin/env node
/** After vite-plugin-singlefile, embed world.bin / world.json / ao.bin so Pages can ship one HTML file. */
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('dist-single');
const htmlPath = path.join(dir, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const worldBin = fs.readFileSync('public/data/world.bin').toString('base64');
const aoBin = fs.existsSync('public/data/ao.bin') ? fs.readFileSync('public/data/ao.bin').toString('base64') : '';
const worldJson = fs.readFileSync('public/data/world.json', 'utf8');
const inject = `<script>
window.__WORLD_JSON = ${worldJson};
window.__WORLD_BIN_B64 = ${JSON.stringify(worldBin)};
window.__AO_BIN_B64 = ${JSON.stringify(aoBin)};
</script>`;
html = html.replace('</head>', inject + '\n</head>');
fs.writeFileSync(htmlPath, html);
console.log('Inlined world data into', htmlPath, 'bytes', html.length);
