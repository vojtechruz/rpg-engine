import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadUniverse, readSources, type Sources, type Universe } from '@rpg-engine/content-schema/node';
import { FilesOutput } from './output.js';
import { briefPrompt, repairPrompt, systemPrompt, type Brief, type PromptMaterial } from './prompt.js';
import type { Provider, ProviderOptions, Turn, Usage } from './providers/types.js';
import { validateScenarioFiles, type Validation } from './validate.js';

export interface GenerateOptions {
  contentRoot: string;
  /** Repository root, for `docs/` and `schemas/`. */
  repoRoot: string;
  universe: string;
  campaign: string;
  brief: Brief;
  provider: Provider;
  /** Scenario of the same universe to show as the example; default: the campaign's first scenario folder. */
  example?: string | undefined;
  /** The scenario this one follows in the campaign. */
  after?: string | undefined;
  /** Repair rounds after the first answer. */
  rounds?: number | undefined;
  /** Accept a scenario that only has warnings once the rounds are used up (default true). */
  allowWarnings?: boolean | undefined;
  force?: boolean | undefined;
  dryRun?: boolean | undefined;
  /** Where the transcript of the run is written; nothing is written when absent. */
  runLogDir?: string | undefined;
  model?: string | undefined;
  effort?: ProviderOptions['effort'];
  log?: ((line: string) => void) | undefined;
}

export interface GenerateResult {
  dir: string;
  files: Sources;
  validation: Validation;
  /** Model turns made, the first answer included. */
  rounds: number;
  usage: Usage;
  written: boolean;
  logFile?: string | undefined;
}

export class GenerationError extends Error {
  constructor(
    readonly code: 'refusal' | 'truncated' | 'bad-json' | 'exists' | 'unknown-universe' | 'no-example' | 'invalid',
    message: string,
    readonly validation?: Validation,
  ) {
    super(message);
  }
}

const sum = (a: Usage, b: Usage): Usage => ({
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
  cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
  cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
});

/** Everything the prompt needs, read from the content folder and the docs. */
export function gatherMaterial(opts: GenerateOptions): PromptMaterial & { universe: Universe } {
  const universeDir = join(opts.contentRoot, 'universes', opts.universe);
  const loaded = loadUniverse(universeDir);
  if (!loaded.data) throw new GenerationError('unknown-universe', `universe "${opts.universe}" does not load from ${universeDir}`);
  const scenariosDir = join(opts.contentRoot, 'campaigns', opts.campaign, 'scenarios');
  const exampleId = opts.example ?? firstScenario(scenariosDir, opts.brief.id);
  if (exampleId === undefined) throw new GenerationError('no-example', `no example scenario found under ${scenariosDir}; pass --example`);
  const exampleFiles = readSources(join(scenariosDir, exampleId));
  if (exampleFiles['scenario.yaml'] === undefined) throw new GenerationError('no-example', `example scenario "${exampleId}" has no scenario.yaml`);
  const campaignFile = join(opts.contentRoot, 'campaigns', opts.campaign, 'campaign.yaml');
  const previousFile = opts.after !== undefined ? join(scenariosDir, opts.after, 'scenario.yaml') : undefined;
  return {
    universe: loaded.data,
    universeFiles: readSources(universeDir),
    exampleFiles: stripAudio(exampleFiles),
    contentModelDoc: readFileSync(join(opts.repoRoot, 'docs/content-model.md'), 'utf8'),
    schemas: {
      scenario: readFileSync(join(opts.repoRoot, 'schemas/scenario.schema.json'), 'utf8'),
      location: readFileSync(join(opts.repoRoot, 'schemas/location.schema.json'), 'utf8'),
      dialogue: readFileSync(join(opts.repoRoot, 'schemas/dialogue.schema.json'), 'utf8'),
      combat: readFileSync(join(opts.repoRoot, 'schemas/combat.schema.json'), 'utf8'),
    },
    campaignText: existsSync(campaignFile) ? readFileSync(campaignFile, 'utf8') : undefined,
    previousScenarioText: previousFile !== undefined && existsSync(previousFile) ? readFileSync(previousFile, 'utf8') : undefined,
  };
}

function firstScenario(scenariosDir: string, except: string): string | undefined {
  if (!existsSync(scenariosDir)) return undefined;
  return readdirSync(scenariosDir)
    .filter((d) => d !== except && existsSync(join(scenariosDir, d, 'scenario.yaml')))
    .sort()[0];
}

/** The example is shown without its generated audio paths, so the model does not copy them. */
function stripAudio(files: Sources): Sources {
  const out: Sources = {};
  for (const [path, text] of Object.entries(files)) {
    out[path] = text
      .split('\n')
      .filter((line) => !/^ *(narration|audio): *(audio[/]|[{] *[a-z]{2}: *audio[/])/.test(line))
      .join('\n');
  }
  return out;
}

/**
 * Generates a scenario: asks the model for the files, validates them with
 * the content loader, and sends the issues back until the scenario loads or
 * the rounds run out. Then writes the files into the campaign folder.
 */
export async function generateScenario(opts: GenerateOptions): Promise<GenerateResult> {
  const log = opts.log ?? (() => undefined);
  const dir = resolve(opts.contentRoot, 'campaigns', opts.campaign, 'scenarios', opts.brief.id);
  if (existsSync(dir) && !opts.force && !opts.dryRun) throw new GenerationError('exists', `${dir} exists; pass --force to overwrite`);
  const material = gatherMaterial(opts);
  const system = systemPrompt(material);
  const turns: Turn[] = [{ role: 'user', text: briefPrompt(opts.brief, material) }];
  const context = { scenarioId: opts.brief.id, exampleFiles: material.exampleFiles };
  const providerOptions: ProviderOptions = { model: opts.model, effort: opts.effort, log };
  const maxRounds = 1 + (opts.rounds ?? 3);
  let usage: Usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
  let files: Sources = {};
  let validation: Validation | undefined;
  let rounds = 0;
  const transcript: { round: number; request: string; response: string; errors: string[]; warnings: string[] }[] = [];

  for (rounds = 1; rounds <= maxRounds; rounds++) {
    log(rounds === 1 ? `round ${rounds}: asking ${opts.provider.id} for the scenario (${Math.round(system.length / 1000)}k characters of context)` : `round ${rounds}: asking for fixes`);
    const response = await opts.provider.generate({ system, turns, context }, providerOptions);
    usage = sum(usage, response.usage);
    if (response.refusal) throw new GenerationError('refusal', `the model declined (${response.refusal.category ?? 'no category'}): ${response.refusal.explanation ?? ''}`);
    if (response.stopReason === 'max_tokens') throw new GenerationError('truncated', 'the answer hit max_tokens; ask for a smaller scenario or raise --max-tokens');
    const output = parseOutput(response.text);
    for (const f of output.files) files[f.path] = f.content;
    if (output.notes) log(`  notes: ${output.notes}`);
    validation = validateScenarioFiles(files, material.universe, opts.brief.id);
    transcript.push({ round: rounds, request: turns[turns.length - 1]!.text, response: response.text, errors: validation.errors, warnings: validation.warnings });
    for (const e of validation.errors) log(`  ${e}`);
    for (const w of validation.warnings) log(`  ${w}`);
    if (validation.errors.length === 0 && validation.warnings.length === 0) break;
    if (rounds === maxRounds) break;
    // A repair round that sent nothing would repeat forever; stop and judge what there is.
    if (rounds > 1 && output.files.length === 0) break;
    turns.push({ role: 'assistant', text: response.text });
    turns.push({ role: 'user', text: repairPrompt([...validation.errors, ...validation.warnings], validation.errors.length === 0) });
  }
  rounds = Math.min(rounds, maxRounds);
  if (!validation) throw new GenerationError('invalid', 'no answer');

  const accepted = validation.errors.length === 0 && (validation.warnings.length === 0 || (opts.allowWarnings ?? true));
  let logFile: string | undefined;
  if (opts.runLogDir !== undefined) {
    mkdirSync(opts.runLogDir, { recursive: true });
    logFile = join(opts.runLogDir, `${opts.brief.id}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    writeFileSync(logFile, JSON.stringify({ brief: opts.brief, universe: opts.universe, campaign: opts.campaign, model: opts.model, rounds, usage, accepted, transcript }, null, 2));
  }
  if (!accepted) throw new GenerationError('invalid', `the scenario still has ${validation.errors.length} error(s) after ${rounds} round(s)`, validation);

  const written = !opts.dryRun;
  if (written) {
    for (const [path, text] of Object.entries(files)) {
      const full = join(dir, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, text.endsWith('\n') ? text : `${text}\n`);
    }
  }
  return { dir, files, validation, rounds, usage, written, logFile };
}

function parseOutput(text: string): FilesOutput {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new GenerationError('bad-json', 'the answer is not JSON');
  }
  const parsed = FilesOutput.safeParse(raw);
  if (!parsed.success) throw new GenerationError('bad-json', `the answer does not match the files format: ${parsed.error.message}`);
  return parsed.data;
}
