import { assembleScenario, formatIssue, type Issue, type Scenario, type Sources, type Universe } from '@rpg-engine/content-schema';

export interface Validation {
  scenario: Scenario | undefined;
  issues: Issue[];
  errors: string[];
  warnings: string[];
}

const ALLOWED = /^(scenario[.]yaml|(locations|dialogues|combats)[/][a-z0-9-]+[.]yaml)$/;

/** Runs the content loader over in-memory files and adds the generator's own checks. */
export function validateScenarioFiles(files: Sources, universe: Universe, expectedId: string): Validation {
  const issues: Issue[] = [];
  for (const path of Object.keys(files)) {
    if (!ALLOWED.test(path)) issues.push({ level: 'error', file: path, path: '', message: 'unexpected file; allowed are scenario.yaml, locations/<id>.yaml, dialogues/<id>.yaml, combats/<id>.yaml' });
  }
  const result = assembleScenario(files, universe);
  issues.push(...result.issues);
  if (result.data) {
    if (result.data.id !== expectedId) issues.push({ level: 'error', file: 'scenario.yaml', path: 'id', message: `id must be "${expectedId}"` });
    if (result.data.universe !== universe.id) issues.push({ level: 'error', file: 'scenario.yaml', path: 'universe', message: `universe must be "${universe.id}"` });
    for (const lang of universe.languages) {
      const name = result.data.name;
      if (typeof name !== 'string' && name[lang] === undefined) issues.push({ level: 'error', file: 'scenario.yaml', path: 'name', message: `missing language "${lang}"` });
    }
    const audio = Object.entries(files).filter(([, text]) => /(^|[^a-z])(audio|narration): *(audio[/]|[{][^}]*audio[/])/m.test(text));
    for (const [path] of audio) issues.push({ level: 'warning', file: path, path: '', message: 'audio paths are generated later; remove them' });
  }
  const errors = issues.filter((i) => i.level === 'error').map(formatIssue);
  const warnings = issues.filter((i) => i.level !== 'error').map(formatIssue);
  return { scenario: errors.length === 0 ? result.data : undefined, issues, errors, warnings };
}
