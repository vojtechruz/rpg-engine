import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { generate } from './generate.js';
import { PROVIDERS, providerById } from './providers/index.js';

// Provider keys may live in the repository's .env (gitignored); variables already set in the environment win.
const envFile = resolve(import.meta.dirname, '../../../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const HELP =`Generate narrator audio for every narration line in the content.

Usage: npm run narrator:generate -- --provider <id> [options]

Options:
  --provider <id>     ${Object.keys(PROVIDERS).join(' | ')} (mock writes silent files)
  --content <dir>     content root (default: ../../content)
  --campaign <id>     only this campaign
  --scenario <id>     only this scenario
  --lang <code>       content language (default: the universe's default language)
  --voice <name>      override the universe's voice (id or name, provider specific)
  --model <name>      override the universe's model
  --only <text>       only lines whose key contains this text (e.g. location/, ending/)
  --limit <n>         generate at most n lines (the rest stay for the next run)
  --write-back        fill the generated paths into the YAML files
  --force             regenerate even when the manifest says a line is current
  --prune             delete files no line uses any more
  --no-normalize      skip ffmpeg loudness normalisation
  --dry-run           only report what would be generated and how many characters it costs
  --help

Keys (from the environment or the repository's .env): ELEVENLABS_API_KEY; GOOGLE_TTS_API_KEY or GOOGLE_ACCESS_TOKEN + GOOGLE_CLOUD_PROJECT;
AZURE_SPEECH_KEY + AZURE_SPEECH_REGION; piper needs "pip install piper-tts" (PIPER_PYTHON picks the interpreter).
Voice settings per provider live in universe.yaml under narrator.tts.`;

const { values } = parseArgs({
  options: {
    provider: { type: 'string' },
    content: { type: 'string' },
    campaign: { type: 'string' },
    scenario: { type: 'string' },
    lang: { type: 'string' },
    voice: { type: 'string' },
    model: { type: 'string' },
    only: { type: 'string' },
    limit: { type: 'string' },
    'write-back': { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
    prune: { type: 'boolean', default: false },
    'no-normalize': { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log(HELP);
  process.exit(0);
}
const providerId = values.provider ?? (values['dry-run'] ? 'mock' : undefined);
if (providerId === undefined) {
  console.error('--provider is required (or use --dry-run to see the plan)\n');
  console.error(HELP);
  process.exit(2);
}

try {
  const summary = await generate({
    contentRoot: resolve(values.content ?? '../../content'),
    provider: providerById(providerId),
    ...(values.campaign !== undefined ? { campaign: values.campaign } : {}),
    ...(values.scenario !== undefined ? { scenario: values.scenario } : {}),
    ...(values.lang !== undefined ? { lang: values.lang } : {}),
    voice: { ...(values.voice !== undefined ? { voice: values.voice } : {}), ...(values.model !== undefined ? { model: values.model } : {}) },
    force: values.force,
    dryRun: values['dry-run'],
    writeBack: values['write-back'],
    prune: values.prune,
    normalize: !values['no-normalize'],
    ...(values.only !== undefined ? { only: values.only } : {}),
    ...(values.limit !== undefined ? { limit: Number(values.limit) } : {}),
    log: (line) => console.log(line),
  });
  const verb = values['dry-run'] ? 'to generate' : 'generated';
  console.log(
    `\n${summary.planned} line(s) planned, ${summary.upToDate} up to date, ${values['dry-run'] ? summary.planned - summary.upToDate : summary.generated} ${verb}` +
      ` (${summary.characters} characters), ${summary.failed.length} failed, ${summary.writtenBack.length} file(s) updated, ${summary.pruned} pruned`,
  );
  process.exit(summary.failed.length > 0 ? 1 : 0);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
