import fs from 'fs';
import path from 'path';

const ASSETS_ROOT = path.resolve('app/public/assets');
const SRC_DIR = path.resolve('app/src');
const INDEX_HTML = path.resolve('app/index.html');
const ASSET_DIRS = ['audio', 'sprites', 'textures', 'fonts'];
const STRICT_ASCII_RE = /^[a-zA-Z0-9._-]+$/;

function walkFiles(dir, exts, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, exts, out);
    } else if (exts.includes(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

console.log('=== Unified All-Assets QA Audit ===\n');

// 1. Audit physical files across all 4 asset directories
const filesByDir = new Map();
let totalPhysicalFiles = 0;
const nonAsciiViolations = [];

for (const folder of ASSET_DIRS) {
  const dirPath = path.join(ASSETS_ROOT, folder);
  if (!fs.existsSync(dirPath)) {
    console.error(`MISSING DIRECTORY: ${dirPath}`);
    process.exit(1);
  }
  const entries = fs.readdirSync(dirPath).filter((name) => fs.statSync(path.join(dirPath, name)).isFile());
  filesByDir.set(folder, new Set(entries));
  totalPhysicalFiles += entries.length;

  const bad = entries.filter((name) => !STRICT_ASCII_RE.test(name));
  for (const name of bad) {
    nonAsciiViolations.push(`${folder}/${name}`);
  }
  console.log(`[${folder.padEnd(8)}] Physical files: ${String(entries.length).padStart(4)} | Non-ASCII/spaces: ${bad.length}`);
}

console.log(`\nTotal physical assets audited: ${totalPhysicalFiles} | Non-ASCII/space violations: ${nonAsciiViolations.length}`);
if (nonAsciiViolations.length > 0) {
  console.error('\nNON-ASCII / SPACE VIOLATIONS:');
  for (const v of nonAsciiViolations.slice(0, 30)) console.error(`  - ${v}`);
}

// 2. Audit all references in app/src/**/*.{json,js,jsx,css} and app/index.html
const sourceFiles = walkFiles(SRC_DIR, ['.json', '.js', '.jsx', '.css']);
if (fs.existsSync(INDEX_HTML)) sourceFiles.push(INDEX_HTML);

const STATIC_REF_RE = /\b(audio|sprites|textures|fonts)\/([^"'`\\\r\n]+\.(?:m4a|mp3|ogg|wav|png|jpg|jpeg|webp|svg|ttf|otf|woff|woff2))\b/gi;
const TEMPLATE_REF_RE = /`([^`\r\n]*?\b(?:audio|sprites|textures|fonts)\/[^`\r\n]*?\$\{[^`\r\n]*?)`/g;

let totalRefs = 0;
const refsByDir = { audio: 0, sprites: 0, textures: 0, fonts: 0 };
const brokenRefs = [];
const badTemplates = [];

for (const filePath of sourceFiles) {
  const txt = fs.readFileSync(filePath, 'utf8');
  const relFile = path.relative(process.cwd(), filePath);

  for (const m of txt.matchAll(STATIC_REF_RE)) {
    const folder = m[1].toLowerCase();
    const filename = m[2];
    if (filename.includes('${')) continue; // Checked separately by TEMPLATE_REF_RE
    totalRefs++;
    refsByDir[folder]++;
    if (!filesByDir.get(folder)?.has(filename)) {
      brokenRefs.push({ file: relFile, ref: `${folder}/${filename}` });
    }
  }

  for (const m of txt.matchAll(TEMPLATE_REF_RE)) {
    const tpl = m[1];
    // Extract the static prefix right after folder/ up to ${
    const prefixMatch = tpl.match(/\b(audio|sprites|textures|fonts)\/([^$]*)\$\{/);
    if (prefixMatch) {
      const staticPrefix = prefixMatch[2];
      if (staticPrefix && !STRICT_ASCII_RE.test(staticPrefix)) {
        badTemplates.push({ file: relFile, template: tpl });
      }
    }
  }
}

console.log('\n=== Reference Integrity Audit (app/src + app/index.html) ===');
for (const folder of ASSET_DIRS) {
  console.log(`[${folder.padEnd(8)}] Static references verified: ${refsByDir[folder]}`);
}
console.log(`Total static references: ${totalRefs} | Broken: ${brokenRefs.length} | Unsafe dynamic templates: ${badTemplates.length}`);

if (brokenRefs.length > 0) {
  console.error('\nBROKEN ASSET REFERENCES:');
  for (const b of brokenRefs.slice(0, 30)) {
    console.error(`  - ${b.file} -> ${b.ref}`);
  }
}

if (badTemplates.length > 0) {
  console.error('\nUNSAFE DYNAMIC TEMPLATE LITERALS:');
  for (const t of badTemplates) {
    console.error(`  - ${t.file} -> \`${t.template}\``);
  }
}

if (nonAsciiViolations.length > 0 || brokenRefs.length > 0 || badTemplates.length > 0) {
  console.error('\nQA AUDIT FAILED.');
  process.exit(1);
}

console.log('\nQA AUDIT PASSED: 100% ASCII compliant & 0 broken references across all assets!');
