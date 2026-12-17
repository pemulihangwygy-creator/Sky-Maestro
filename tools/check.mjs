// Syntax-check every JS file in the project with `node --check`.
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const roots = ['js', 'tools', 'test'];
const files = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (['.js', '.mjs'].includes(extname(name))) files.push(p);
  }
}

for (const r of roots) {
  try { walk(r); } catch (e) { /* missing dir */ }
}

let failed = 0;
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    console.log('  ok  ', f);
  } catch (e) {
    failed++;
    console.error(' FAIL ', f);
    console.error(String(e.stderr || e.message));
  }
}
console.log(failed === 0 ? `All ${files.length} files passed --check` : `${failed} file(s) failed`);
process.exit(failed === 0 ? 0 : 1);
