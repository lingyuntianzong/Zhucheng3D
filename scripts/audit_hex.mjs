/**
 * Count raw hex color literals (`0x...` and `#rrggbb` / `#rgb`) in src/, excluding src/style/.
 * Tracks Phase 9 palette-token migration progress without mutating any file.
 *
 * Usage:
 *   node scripts/audit_hex.mjs
 *   node scripts/audit_hex.mjs --top=25
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const STYLE_DIR = path.join(SRC_DIR, 'style');
const topArg = process.argv.find((a) => a.startsWith('--top='));
const TOP_N = topArg ? Number(topArg.slice('--top='.length)) : 30;

const HEX_NUM_RE = /\b0x[0-9a-fA-F]{6}\b/g;
const HEX_CSS_RE = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (full === STYLE_DIR) continue;
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|mjs|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const rows = [];
let total = 0;

for (const file of walk(SRC_DIR)) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const txt = fs.readFileSync(file, 'utf8');
  const numMatches = txt.match(HEX_NUM_RE) ?? [];
  const cssMatches = txt.match(HEX_CSS_RE) ?? [];
  const count = numMatches.length + cssMatches.length;
  if (count > 0) {
    rows.push({ file: rel, count, num: numMatches.length, css: cssMatches.length });
    total += count;
  }
}

rows.sort((a, b) => b.count - a.count);
console.log(`Total raw hex literals outside src/style/: ${total} across ${rows.length} files`);
console.log(`Top ${Math.min(TOP_N, rows.length)} files:`);
for (const r of rows.slice(0, TOP_N)) {
  console.log(`  ${String(r.count).padStart(4)}  ${r.file}  (0x=${r.num}, #=${r.css})`);
}
