import fs from 'fs';
import path from 'path';

const DRY_RUN = process.argv.includes('--dry-run');
const ASSETS_ROOT = path.resolve('app/public/assets');
const SRC_DIR = path.resolve('app/src');
const INDEX_HTML = path.resolve('app/index.html');
const TARGET_DIRS = ['sprites', 'textures'];

function sanitizeFilename(filename) {
  const ext = path.extname(filename);
  const base = path.basename(filename, ext);
  const clean = base
    // Repair known CP437/Mojibake byte '§' (from Spanish 'ñ' in "montaña")
    .replace(/§/g, 'n')
    // Normalize accents and ñ -> ASCII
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

const allRenames = []; // { folder, oldName, newName, oldRel, newRel }

for (const folder of TARGET_DIRS) {
  const dirPath = path.join(ASSETS_ROOT, folder);
  const allFiles = fs.readdirSync(dirPath).filter((name) => {
    const full = path.join(dirPath, name);
    return fs.statSync(full).isFile();
  });

  const usedTargets = new Set();

  // First pass: reserve unchanged files (case-insensitive for Windows safety)
  for (const f of allFiles) {
    const clean = sanitizeFilename(f);
    if (clean === f) {
      usedTargets.add(f.toLowerCase());
    }
  }

  let folderCount = 0;
  // Second pass: map files that need renaming
  for (const f of allFiles) {
    let clean = sanitizeFilename(f);
    if (clean === f) continue;

    // Collision guard (allow case-only rename of the exact same file)
    if (usedTargets.has(clean.toLowerCase()) && clean.toLowerCase() !== f.toLowerCase()) {
      const ext = path.extname(clean);
      const base = path.basename(clean, ext);
      let idx = 2;
      while (usedTargets.has(`${base}_${idx}${ext}`.toLowerCase())) idx++;
      clean = `${base}_${idx}${ext}`;
    }
    usedTargets.add(clean.toLowerCase());
    allRenames.push({
      folder,
      oldName: f,
      newName: clean,
      oldRel: `${folder}/${f}`,
      newRel: `${folder}/${clean}`
    });
    folderCount++;
  }

  console.log(`[${folder}] Total files: ${allFiles.length} | To standardize: ${folderCount}`);
}

console.log(`Total files to standardize across ${TARGET_DIRS.join(', ')}: ${allRenames.length}`);

// Log all non-ASCII or special renames for audit visibility
const nonAsciiRenames = allRenames.filter((r) => /[^\x20-\x7E]/.test(r.oldName));
if (nonAsciiRenames.length > 0) {
  console.log('\nNon-ASCII / corrupt filenames to fix:');
  for (const r of nonAsciiRenames) {
    console.log(`  ${r.oldRel}  -->  ${r.newRel}`);
  }
}

// 1. Rename physical files
if (!DRY_RUN) {
  for (const r of allRenames) {
    const dirPath = path.join(ASSETS_ROOT, r.folder);
    const oldPath = path.join(dirPath, r.oldName);
    const newPath = path.join(dirPath, r.newName);
    if (r.oldName.toLowerCase() === r.newName.toLowerCase()) {
      // Case-only rename on Windows requires two-step rename
      const tmpPath = path.join(dirPath, `__tmp_rename_${Date.now()}_${r.newName}`);
      fs.renameSync(oldPath, tmpPath);
      fs.renameSync(tmpPath, newPath);
    } else {
      fs.renameSync(oldPath, newPath);
    }
  }
  console.log(`\nRenamed ${allRenames.length} physical files.`);
} else {
  console.log('\n[DRY-RUN] Skipping physical file renames.');
}

// 2. Replace exact folder-qualified references first (longest first)
const sortedRenames = [...allRenames].sort((a, b) => b.oldRel.length - a.oldRel.length);
const targetFiles = walkFiles(SRC_DIR, ['.json', '.js', '.jsx', '.css']);
if (fs.existsSync(INDEX_HTML)) targetFiles.push(INDEX_HTML);

let filesModified = 0;
let totalReplacements = 0;

for (const filePath of targetFiles) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  for (const r of sortedRenames) {
    if (content.includes(r.oldRel)) {
      const parts = content.split(r.oldRel);
      totalReplacements += parts.length - 1;
      content = parts.join(r.newRel);
      changed = true;
    }
  }

  if (changed) {
    if (!DRY_RUN) {
      fs.writeFileSync(filePath, content, 'utf8');
    }
    filesModified++;
    console.log(`${DRY_RUN ? '[DRY-RUN] Would update' : 'Updated'}: ${path.relative(process.cwd(), filePath)}`);
  }
}

console.log(
  `\n${DRY_RUN ? '[DRY-RUN] Summary:' : 'Done!'} ${filesModified} source files, ${totalReplacements} reference updates.`
);
