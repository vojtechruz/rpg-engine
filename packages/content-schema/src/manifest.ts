import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { formatIssue, hasErrors } from './load/issues.js';
import { loadContentRoot } from './load/loader.js';

/** Writes `manifest.json` into the content root so a browser client can fetch the content. */
const root = resolve(process.argv[2] ?? 'content');
const result = loadContentRoot(root);
for (const issue of result.issues) console.log(formatIssue(issue));
if (hasErrors(result.issues)) process.exit(1);
const file = join(root, 'manifest.json');
writeFileSync(file, JSON.stringify(result.manifest, null, 2) + '\n');
console.log(`wrote ${file}`);
