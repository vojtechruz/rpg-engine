// Copies the repository's content/ folder into public/content so the dev server
// and the build can serve it. Angular only serves assets from inside the app root.
// The copy is made in place (overwrite, then prune what the source no longer
// has) rather than by deleting the folder first: a running dev server stops
// serving a folder that is removed under it, even when it comes right back.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, '../../../content');
const target = resolve(here, '../public/content');

if (!existsSync(source)) {
  console.error(`content folder not found: ${source}`);
  process.exit(1);
}

const skip = (p) => p.endsWith('README.md');

/** Every file and folder under `root`, deepest first, as relative paths. */
function walk(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(root, full, out);
    out.push(relative(root, full));
  }
  return out;
}

mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true, force: true, filter: (p) => !skip(p) });
const wanted = new Set(walk(source).filter((p) => !skip(join(source, p))));
let pruned = 0;
for (const p of walk(target)) {
  if (wanted.has(p)) continue;
  rmSync(join(target, p), { recursive: true, force: true });
  pruned++;
}
console.log(`synced ${source} -> ${target}${pruned ? ` (${pruned} stale entr${pruned === 1 ? 'y' : 'ies'} removed)` : ''}`);
