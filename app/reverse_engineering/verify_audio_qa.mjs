import fs from 'fs';
import path from 'path';
import http from 'http';

const AUDIO_DIR = path.resolve('app/public/assets/audio');
const DIST_DIR = path.resolve('app/dist');
const SRC_DIR = path.resolve('app/src');

const audioFiles = new Set(fs.readdirSync(AUDIO_DIR));
const nonAscii = [...audioFiles].filter((f) => /[^a-zA-Z0-9._-]/.test(f));
console.log(`Physical audio files: ${audioFiles.size} | Non-ASCII/spaces: ${nonAscii.length}`);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(json|js|jsx|css)$/.test(e.name)) out.push(p);
  }
  return out;
}

let totalRefs = 0;
const broken = [];
for (const f of walk(SRC_DIR)) {
  const txt = fs.readFileSync(f, 'utf8');
  for (const m of txt.matchAll(/audio\/([^"'`\\\r\n]+\.m4a)/g)) {
    totalRefs++;
    if (!audioFiles.has(m[1])) broken.push({ file: path.relative(process.cwd(), f), ref: m[1] });
  }
}
console.log(`Total audio/*.m4a references in app/src: ${totalRefs} | Broken: ${broken.length}`);
if (broken.length > 0) {
  console.error('BROKEN REFS:', broken.slice(0, 20));
  process.exit(1);
}

// Verify HTTP 200 OK against app/dist/ for all DeliveringFlowersCanvas.jsx audio refs
const flowersTxt = fs.readFileSync(path.resolve('app/src/components/minigames/DeliveringFlowersCanvas.jsx'), 'utf8');
const flowersAudios = [...new Set([...flowersTxt.matchAll(/audio\/([^"'`\\]+\.m4a)/g)].map((m) => m[1]))];

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  const fp = path.join(DIST_DIR, rel);
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200, { 'Content-Type': 'audio/mp4' });
    fs.createReadStream(fp).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

let failedHttp = 0;
for (const name of flowersAudios) {
  const url = `http://127.0.0.1:${port}/assets/audio/${encodeURIComponent(name)}`;
  const res = await fetch(url);
  const buf = await res.arrayBuffer();
  const ok = res.status === 200 && buf.byteLength > 1000;
  console.log(`HTTP ${res.status} (${buf.byteLength} bytes) -> ${name}`);
  if (!ok) failedHttp++;
}

server.close();
if (failedHttp > 0) process.exit(1);
console.log(`ALL ${flowersAudios.length} DeliveringFlowersCanvas audio clips verified HTTP 200 OK!`);
