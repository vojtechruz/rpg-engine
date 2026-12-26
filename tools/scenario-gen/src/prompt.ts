import type { Sources, Universe } from '@rpg-engine/content-schema';

export interface Brief {
  /** Scenario id, kebab-case; also the folder name. */
  id: string;
  /** What the scenario is about, in the author's words. Any language. */
  brief: string;
  acts?: number | undefined;
  locations?: number | undefined;
  /** Rough length in in-game hours, used for the time budget and deadlines. */
  hours?: number | undefined;
}

export interface PromptMaterial {
  universe: Universe;
  /** The universe's YAML files, as written. */
  universeFiles: Sources;
  /** One finished scenario of the same universe, as the model's example. */
  exampleFiles: Sources;
  /** `docs/content-model.md`. */
  contentModelDoc: string;
  /** The JSON schemas of the files a scenario is made of, from `schemas/`. */
  schemas: FileSchemas;
  /** `campaign.yaml` of the target campaign, when the scenario joins one. */
  campaignText?: string | undefined;
  /** The scenario this one follows, so its endings and flags can be used. */
  previousScenarioText?: string | undefined;
}

export interface FileSchemas {
  /** `scenario.yaml`. */
  scenario: string;
  /** One entry of a `locations/<place>.yaml` list. */
  location: string;
  /** `dialogues/<id>.yaml`. */
  dialogue: string;
  /** `combats/<id>.yaml`. */
  combat: string;
}

const fence = (lang: string, text: string) => '```' + lang + '\n' + text.trimEnd() + '\n```';

/** The schemas are generated pretty-printed; the prompt carries them without the whitespace. */
const compactJson = (text: string): string => JSON.stringify(JSON.parse(text));

function schemasSection(s: FileSchemas): string {
  const parts: [string, string, string][] = [
    ['scenario.yaml', 'the scenario manifest', s.scenario],
    ['locations/<place>.yaml', 'a list of locations: the place first, then its rooms with `parent` set to the place', s.location],
    ['dialogues/<id>.yaml', 'one dialogue', s.dialogue],
    ['combats/<id>.yaml', 'one combat', s.combat],
  ];
  return `# JSON schemas (what the loader accepts)\n\n${parts.map(([file, what, json]) => `## \`${file}\`: ${what}\n${fence('json', compactJson(json))}`).join('\n\n')}`;
}

function filesSection(title: string, files: Sources): string {
  const parts = Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, text]) => `### ${path}\n${fence('yaml', text)}`);
  return `## ${title}\n\n${parts.join('\n\n')}`;
}

/**
 * The system prompt: stable for a universe and example, so it is cached
 * across repair rounds and across scenarios generated in a row.
 */
export function systemPrompt(m: PromptMaterial): string {
  const langs = m.universe.languages.join(', ');
  return [
    `You write scenarios for a data-driven investigative RPG. A scenario is a set of YAML files that a strict loader validates: Zod schemas, reference checks against the universe, and a lint pass. Your output is loaded by code, never read by a human first, so it must validate exactly. You will be told every validation issue and asked to fix it.`,
    `# Rules

- Use only ids that exist in the universe below for skills, attributes, resources, items, enemies, conditions, abilities, perks, backgrounds and random events. Never invent a universe entity; if the brief needs one that is missing, use the closest existing one.
- Ids inside the scenario (locations, clues, options, dialogues, nodes, combats, acts, goals, endings, flags, counters) are kebab-case, ASCII, unique within their kind.
- Every text players see is a map with one entry per universe language: ${langs}. Czech uses full diacritics. Write prose that is terse, concrete and atmospheric, in the voice of the universe's narrator description.
- Do not add \`audio\` or \`narration.audio\` paths; recordings are generated later. An \`image\` path like \`images/<location-id>.png\` is fine.
- Files: \`scenario.yaml\` (acts, goals, deadline, timed events, endings), \`locations/<place>.yaml\` holding one place and its rooms as a list, \`dialogues/<id>.yaml\` and \`combats/<id>.yaml\` holding one entity each. Paths are relative to the scenario folder.
- YAML: quote any scalar containing ": ", " #", leading quotes or braces. Flow maps \`{ cs: "...", en: "..." }\` need quoted values when the text has punctuation like colons or quotes. Prefer block style for long texts.
- Design: a blocking clue needs at least two options with different skills; every location is reachable from the start; the first act's goal is reachable by at least two paths; include at least one timed event, a deadline with a failure ending, one mandatory and one optional combat (built from universe enemies), one dialogue with a check, items with a use, and endings of outcome success, partial and failure whose \`effects\` set story flags later scenarios can read. Costs in minutes are realistic for the setting.
- A scenario that continues an earlier one may read that scenario's flags and items in \`visibleIf\`, option \`condition\` and exit \`condition\`; give the carried items a shortcut, never a dead end.`,
    `# Output

Reply with one JSON object: \`{ "files": [{ "path": "...", "content": "..." }], "notes": "..." }\`. \`content\` is the complete text of that file. On the first turn send every file. When asked to fix issues, send only the files that change, complete, and explain in \`notes\`; a file you omit stays as it was.`,
    `# Content model\n\n${m.contentModelDoc.trim()}`,
    schemasSection(m.schemas),
    filesSection(`Universe \`${m.universe.id}\``, m.universeFiles),
    filesSection('A finished scenario of this universe, as the example of style and structure', m.exampleFiles),
  ].join('\n\n');
}

/** The first user turn: the brief and its constraints. */
export function briefPrompt(brief: Brief, m: PromptMaterial): string {
  const wants: string[] = [];
  if (brief.acts !== undefined) wants.push(`${brief.acts} act(s)`);
  if (brief.locations !== undefined) wants.push(`about ${brief.locations} locations (places plus rooms)`);
  if (brief.hours !== undefined) wants.push(`roughly ${brief.hours} in-game hours of play before the final deadline`);
  const parts = [
    `Write the scenario \`${brief.id}\` for universe \`${m.universe.id}\`. The \`id\` field of scenario.yaml must be exactly \`${brief.id}\` and \`universe\` must be \`${m.universe.id}\`.`,
    `Brief:\n${brief.brief.trim()}`,
  ];
  if (wants.length > 0) parts.push(`Size: ${wants.join('; ')}.`);
  if (m.campaignText !== undefined) parts.push(`It will become a node of this campaign:\n${fence('yaml', m.campaignText)}`);
  if (m.previousScenarioText !== undefined) {
    parts.push(
      `It follows this scenario; the party arrives with its flags (set by the endings and during play), items and wounds. Use at least two of those flags or items for shortcuts or extra options:\n${fence('yaml', m.previousScenarioText)}`,
    );
  }
  parts.push('Send every file of the scenario.');
  return parts.join('\n\n');
}

/** A repair turn: the loader's issues, verbatim. */
export function repairPrompt(issues: string[], onlyWarnings: boolean): string {
  const list = issues.map((i) => `- ${i}`).join('\n');
  return onlyWarnings
    ? `The scenario loads, but the lint pass warns:\n${list}\n\nFix what you can without changing the story; send only the changed files, complete.`
    : `The loader rejected the scenario:\n${list}\n\nFix every issue. Send only the changed files, complete. Do not rename ids that other files refer to unless you send those files too.`;
}
