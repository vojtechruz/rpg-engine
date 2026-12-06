// Turns every universe skin of the design bible (docs/design-bible/universes/<id>/tokens.yaml)
// into the theme the app loads at runtime: public/themes/<id>.json, checked against the theme
// contract and merged over the engine defaults (docs/design-bible/tokens.yaml), plus the
// universe's font files copied out of its @fontsource packages into public/themes/fonts/.
// Runs with the content sync before start, build and test (`npm run build-themes`); a universe
// that misses a contract key fails the build with the key's name.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { contrastFailures } from '../src/app/theme/contrast';
import { buildTheme, type EngineTokens, type Theme } from '../src/app/theme/theme-tokens';

const here = dirname(fileURLToPath(import.meta.url));
const bible = resolve(here, '../../../docs/design-bible');
const target = resolve(here, '../public/themes');
const require = createRequire(import.meta.url);

const engineFile = join(bible, 'tokens.yaml');
if (!existsSync(engineFile)) {
  console.error(`design bible not found: ${engineFile}`);
  process.exit(1);
}
const engine = parse(readFileSync(engineFile, 'utf8')) as EngineTokens;
const universesDir = join(bible, 'universes');
const ids = existsSync(universesDir) ? readdirSync(universesDir, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(universesDir, d.name, 'tokens.yaml'))).map((d) => d.name) : [];

mkdirSync(target, { recursive: true });
let failed = false;
const built: string[] = [];
for (const id of ids) {
  const file = join(universesDir, id, 'tokens.yaml');
  const result = buildTheme(id, engine, parse(readFileSync(file, 'utf8')));
  for (const w of result.warnings) console.warn(`warning: ${w}`);
  if (!result.theme) {
    for (const e of result.errors) console.error(`error: ${e}`);
    console.error(`${file} does not fill the theme contract (docs/design-bible/README.md); see the errors above`);
    failed = true;
    continue;
  }
  const theme = result.theme;
  for (const p of contrastFailures(theme)) {
    console.warn(`warning: ${id}: contrast ${p.ratio.toFixed(2)}:1 < ${p.required}:1 for ${p.what} (${p.foreground} on ${p.background}); see docs/design-bible/09-accessibility-motion.md`);
  }
  try {
    theme.fonts = bundleFonts(theme);
  } catch (err) {
    console.error(`error: ${id}: ${err instanceof Error ? err.message : String(err)}`);
    failed = true;
    continue;
  }
  writeFileSync(join(target, `${id}.json`), JSON.stringify(theme, null, 2) + '\n');
  built.push(id);
}
if (failed) process.exit(1);
console.log(`built theme${built.length === 1 ? '' : 's'} ${built.join(', ') || '(none)'} -> ${target}`);

interface FontMetadata {
  weights: number[];
  styles: string[];
}

/**
 * Copies the stylesheets and woff2 files a universe needs from each `@fontsource` package it
 * names: the weights of its typography (nearest available) in the normal style, plus the
 * italic of the body weight when the package has one. Returns the stylesheet paths to link.
 */
function bundleFonts(theme: Theme): string[] {
  const links: string[] = [];
  const wanted = [...new Set(Object.values(theme.typography.weights))].sort((a, b) => a - b);
  for (const pkg of theme.typography.sources) {
    const name = pkg.replace(/^@fontsource\//, '');
    let root: string;
    try {
      root = dirname(require.resolve(`${pkg}/package.json`));
    } catch {
      throw new Error(`font package ${pkg} is not installed; add it to the dependencies of apps/game (npm install -w @rpg-engine/game ${pkg})`);
    }
    const meta = JSON.parse(readFileSync(join(root, 'metadata.json'), 'utf8')) as FontMetadata;
    const weights = [...new Set(wanted.map((w) => nearest(meta.weights, w)))];
    const sheets = weights.map((w) => `${w}.css`);
    if (meta.styles.includes('italic')) sheets.push(`${nearest(meta.weights, theme.typography.weights.body)}-italic.css`);
    const out = join(target, 'fonts', name);
    mkdirSync(join(out, 'files'), { recursive: true });
    for (const sheet of sheets) {
      const source = join(root, sheet);
      if (!existsSync(source)) continue;
      const css = readFileSync(source, 'utf8');
      // Keep only the woff2 source of every face: the woff fallback is never requested by a browser that has woff2.
      const slim = css.replace(/,\s*url\(\.\/files\/[^)]+\.woff\)\s*format\('woff'\)/g, '');
      writeFileSync(join(out, sheet), slim);
      for (const m of slim.matchAll(/url\(\.\/files\/([^)]+\.woff2)\)/g)) {
        const fileName = m[1]!;
        copyFileSync(join(root, 'files', fileName), join(out, 'files', fileName));
      }
      links.push(`themes/fonts/${name}/${sheet}`);
    }
  }
  return links;
}

/** The available weight closest to the wanted one, the heavier on a tie. */
function nearest(available: number[], wanted: number): number {
  return [...available].sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted) || b - a)[0] ?? wanted;
}
