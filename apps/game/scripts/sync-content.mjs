// Copies the repository's content/ folder into public/content so the dev server
// and the build can serve it. Angular only serves assets from inside the app root.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, '../../../content');
const target = resolve(here, '../public/content');

if (!existsSync(source)) {
  console.error(`content folder not found: ${source}`);
  process.exit(1);
}
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true, filter: (p) => !p.endsWith('README.md') });
console.log(`synced ${source} -> ${target}`);
