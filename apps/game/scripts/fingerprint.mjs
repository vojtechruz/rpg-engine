// After the build: gives every picture and sound of the built game an address that changes
// with its content, so a browser may keep it for good (design bible 10 "Loading and cache").
// A file `content/a/b.webp` is copied to `m/<hash>/b.webp`, and `asset-map.json` tells the app
// the hash by the file's plain address. `_headers` marks `/m/*` as never changing. The plain
// copy stays: an address the app did not look up still works, it is only asked about each time.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '../dist/game/browser');
const ROOTS = ['content', 'sfx'];
const MEDIA = /\.(webp|png|jpe?g|svg|mp3|ogg|m4a)$/i;

if (!existsSync(dist)) {
  console.error(`build output not found: ${dist}`);
  process.exit(1);
}

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) files(full, out);
    else if (MEDIA.test(name)) out.push(full);
  }
  return out;
}

const target = join(dist, 'm');
rmSync(target, { recursive: true, force: true });
const map = {};
let bytes = 0;
for (const root of ROOTS) {
  const dir = join(dist, root);
  if (!existsSync(dir)) continue;
  for (const file of files(dir)) {
    const data = readFileSync(file);
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 12);
    const to = join(target, hash, basename(file));
    mkdirSync(dirname(to), { recursive: true });
    cpSync(file, to);
    map[relative(dist, file).split('\\').join('/')] = hash;
    bytes += data.length;
  }
}
writeFileSync(join(dist, 'asset-map.json'), JSON.stringify(map));
console.log(`fingerprinted ${Object.keys(map).length} files (${(bytes / 1048576).toFixed(1)} MB) -> m/`);
