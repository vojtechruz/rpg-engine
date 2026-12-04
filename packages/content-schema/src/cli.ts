import { resolve } from 'node:path';
import { formatIssue, hasErrors } from './load/issues.js';
import { loadContentRoot } from './load/loader.js';

const root = resolve(process.argv[2] ?? 'content');
const result = loadContentRoot(root);
for (const issue of result.issues) console.log(formatIssue(issue));
console.log(
  `\n${result.universes.size} universe(s), ${result.campaigns.size} campaign(s), ${result.scenarios.size} scenario(s); ` +
    `${result.issues.filter((i) => i.level === 'error').length} error(s), ${result.issues.filter((i) => i.level === 'warning').length} warning(s)`,
);
process.exit(hasErrors(result.issues) ? 1 : 0);
