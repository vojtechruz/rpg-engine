import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { GenerationError, generateScenario } from './generate.js';
import { PROVIDERS, providerById } from './providers/index.js';

const HELP = `Generate a scenario from a brief with Claude, validate it with the content loader and repair it until it loads.

Usage: npm run scenario:generate -- --universe <id> --campaign <id> --id <scenario-id> --brief "<text>" [options]

Options:
  --universe <id>     universe the scenario is written for (content/universes/<id>)
  --campaign <id>     campaign folder the scenario is written into (content/campaigns/<id>/scenarios/<scenario-id>)
  --id <id>           scenario id, kebab-case
  --brief <text>      what the scenario is about; or --brief-file <path>
  --after <id>        the scenario this one follows; its endings and flags go into the prompt
  --example <id>      scenario shown to the model as the example (default: the campaign's first scenario folder)
  --acts <n>          number of acts            --locations <n>   rough number of locations
  --hours <n>         rough length in in-game hours before the final deadline
  --provider <id>     ${Object.keys(PROVIDERS).join(' | ')} (default claude; mock copies the example without an API key)
  --model <id>        model (default claude-fable-5-2; claude-opus-5-5 is the cheaper, leaner choice)
  --effort <level>    low | medium | high | xhigh | max (default high)
  --rounds <n>        repair rounds after the first answer (default 3)
  --strict            refuse a scenario that still has warnings after the rounds
  --force             overwrite an existing scenario folder
  --dry-run           generate and validate, write nothing into content/
  --content <dir>     content root (default: ../../content)
  --help

Credentials come from the environment only: ANTHROPIC_API_KEY, or the profile of "ant auth login".
Each run writes its transcript to tools/scenario-gen/runs/ (ignored by git).`;

const { values } = parseArgs({
  options: {
    universe: { type: 'string' },
    campaign: { type: 'string' },
    id: { type: 'string' },
    brief: { type: 'string' },
    'brief-file': { type: 'string' },
    after: { type: 'string' },
    example: { type: 'string' },
    acts: { type: 'string' },
    locations: { type: 'string' },
    hours: { type: 'string' },
    provider: { type: 'string', default: 'claude' },
    model: { type: 'string' },
    effort: { type: 'string' },
    rounds: { type: 'string' },
    strict: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    content: { type: 'string' },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log(HELP);
  process.exit(0);
}
const brief = values.brief ?? (values['brief-file'] !== undefined ? readFileSync(values['brief-file'], 'utf8') : undefined);
if (values.universe === undefined || values.campaign === undefined || values.id === undefined || brief === undefined) {
  console.error('--universe, --campaign, --id and --brief (or --brief-file) are required\n');
  console.error(HELP);
  process.exit(2);
}
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
type Effort = (typeof EFFORTS)[number];
const effort = values.effort as Effort | undefined;
if (effort !== undefined && !EFFORTS.includes(effort)) {
  console.error(`--effort must be one of ${EFFORTS.join(', ')}`);
  process.exit(2);
}
const num = (s: string | undefined) => (s === undefined ? undefined : Number(s));
const here = resolve(import.meta.dirname, '..');

try {
  const result = await generateScenario({
    contentRoot: resolve(values.content ?? resolve(here, '../../content')),
    repoRoot: resolve(here, '../..'),
    universe: values.universe,
    campaign: values.campaign,
    brief: { id: values.id, brief, acts: num(values.acts), locations: num(values.locations), hours: num(values.hours) },
    provider: providerById(values.provider),
    example: values.example,
    after: values.after,
    rounds: num(values.rounds),
    allowWarnings: !values.strict,
    force: values.force,
    dryRun: values['dry-run'],
    runLogDir: resolve(here, 'runs'),
    model: values.model,
    effort,
    log: (line) => console.log(line),
  });
  const u = result.usage;
  console.log(
    `${result.written ? 'wrote' : 'validated (dry run)'} ${Object.keys(result.files).length} file(s) ${result.written ? `into ${result.dir}` : ''}` +
      ` after ${result.rounds} round(s); ${result.validation.warnings.length} warning(s);` +
      ` tokens in ${u.inputTokens} (cache read ${u.cacheReadTokens}, written ${u.cacheWriteTokens}) out ${u.outputTokens}`,
  );
  if (result.logFile !== undefined) console.log(`transcript: ${result.logFile}`);
  if (result.written) {
    console.log(`next: add the scenario to content/campaigns/${values.campaign}/campaign.yaml, run "npm run content:validate" and "npm run content:manifest", then "npm run narrator:generate -- --provider piper --scenario ${values.id} --write-back".`);
  }
} catch (err) {
  if (err instanceof GenerationError) {
    console.error(`error (${err.code}): ${err.message}`);
    for (const e of err.validation?.errors ?? []) console.error(`  ${e}`);
    process.exit(1);
  }
  throw err;
}
