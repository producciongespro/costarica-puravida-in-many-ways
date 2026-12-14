import fs from 'fs';
import path from 'path';

const AUDIO_DIR = path.resolve('app/public/assets/audio');
const DATA_DIR = path.resolve('app/src/data');
const SRC_DIR = path.resolve('app/src');

function sanitizeFilename(filename) {
  const ext = path.extname(filename);
  const base = path.basename(filename, ext);
  // Normalize accents and ñ -> ASCII
  let clean = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Remove commas, quotes, parens, ellipsis, apostrophes, accents
    .replace(/[,“”()"'’´…]/g, '')
    // Replace any remaining non-ASCII-safe chars (except space, dot, hyphen, underscore)
    .replace(/[^a-zA-Z0-9._\- ]/g, '')
    // Collapse whitespace to single underscore
    .trim()
    .replace(/\s+/g, '_')
    // Collapse multiple underscores
    .replace(/_+/g, '_');

  return `${clean}${ext.toLowerCase()}`;
}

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

const allFiles = fs.readdirSync(AUDIO_DIR);
const renameMap = new Map(); // oldName -> newName
const usedTargets = new Set();

// First pass: register unchanged files
for (const f of allFiles) {
  const clean = sanitizeFilename(f);
  if (clean === f) {
    usedTargets.add(f.toLowerCase());
  }
}

// Second pass: map files that need renaming
for (const f of allFiles) {
  let clean = sanitizeFilename(f);
  if (clean === f) continue;

  // Collision guard
  if (usedTargets.has(clean.toLowerCase())) {
    const ext = path.extname(clean);
    const base = path.basename(clean, ext);
    let idx = 2;
    while (usedTargets.has(`${base}_${idx}${ext}`.toLowerCase())) idx++;
    clean = `${base}_${idx}${ext}`;
  }
  usedTargets.add(clean.toLowerCase());
  renameMap.set(f, clean);
}

console.log(`Total audio files: ${allFiles.length}`);
console.log(`Files to standardize: ${renameMap.size}`);

// 1. Rename physical files in app/public/assets/audio/
for (const [oldName, newName] of renameMap.entries()) {
  const oldPath = path.join(AUDIO_DIR, oldName);
  const newPath = path.join(AUDIO_DIR, newName);
  fs.renameSync(oldPath, newPath);
}
console.log(`Renamed ${renameMap.size} physical audio files.`);

// 2. Replace exact references in app/src/data/*.json and app/src/**/*.{js,jsx,css}
// Sort by longest oldName first to avoid partial substring collisions
const sortedEntries = [...renameMap.entries()].sort((a, b) => b[0].length - a[0].length);
const targetFiles = walkFiles(SRC_DIR, ['.json', '.js', '.jsx', '.css']);

let filesModified = 0;
let totalReplacements = 0;

for (const filePath of targetFiles) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;
  for (const [oldName, newName] of sortedEntries) {
    if (content.includes(oldName)) {
      const parts = content.split(oldName);
      totalReplacements += parts.length - 1;
      content = parts.join(newName);
      changed = true;
    }
  }
  if (changed) {
    fs.writeFileSync(filePath, content, 'utf8');
    filesModified++;
    console.log(`Updated: ${path.relative(process.cwd(), filePath)}`);
  }
}

console.log(`Done! Modified ${filesModified} files with ${totalReplacements} reference updates.`);
