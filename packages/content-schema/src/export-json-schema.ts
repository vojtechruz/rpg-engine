import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as z from 'zod';
import { GameManifest } from './game/game.js';
import { Campaign } from './scenario/campaign.js';
import { Location } from './scenario/location.js';
import { Combat, Dialogue, Merchant, ScenarioManifest } from './scenario/scenario.js';
import { UniverseManifest, universeEntityFiles } from './universe/universe.js';

/** Writes JSON Schema files, used as the contract for AI content generation. */
const out = resolve(process.argv[2] ?? 'schemas');
mkdirSync(out, { recursive: true });
const schemas: Record<string, z.ZodType> = {
  'universe.schema.json': UniverseManifest,
  'scenario.schema.json': ScenarioManifest,
  'location.schema.json': Location,
  'dialogue.schema.json': Dialogue,
  'combat.schema.json': Combat,
  'merchant.schema.json': Merchant,
  'campaign.schema.json': Campaign,
  'game.schema.json': GameManifest,
  ...Object.fromEntries(Object.entries(universeEntityFiles).map(([f, s]) => [f.replace('.yaml', '.schema.json'), s])),
};
for (const [name, schema] of Object.entries(schemas)) {
  const json = z.toJSONSchema(schema, { io: 'input', cycles: 'ref', reused: 'ref' });
  writeFileSync(join(out, name), JSON.stringify(json, null, 2) + '\n');
  console.log(`wrote ${join(out, name)}`);
}
