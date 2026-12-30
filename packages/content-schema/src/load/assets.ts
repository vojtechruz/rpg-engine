import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { GameManifest } from '../game/game.js';
import type { Scenario } from '../scenario/scenario.js';
import type { Universe } from '../universe/universe.js';
import type { Issue } from './issues.js';

/**
 * Warnings for image files the content declares but its folder does not hold (design bible
 * 10: paths are relative to the declaring folder). A missing file is a warning, not an error:
 * the game shows the placeholder frame in its place.
 */
export function universeAssetIssues(universe: Universe, dir: string): Issue[] {
  const issues: Issue[] = [];
  const check = (file: string, path: string, asset: string | undefined) => {
    if (asset !== undefined && !existsSync(join(dir, asset))) issues.push({ level: 'warning', file, path, message: `image file not found: ${asset}` });
  };
  universe.archetypes.forEach((a, i) => check('archetypes.yaml', `archetypes[${i}].portrait`, a.portrait));
  universe.archetypes.forEach((a, i) => a.looks.forEach((l, li) => check('archetypes.yaml', `archetypes[${i}].looks[${li}].portrait`, l.portrait)));
  Object.keys(universe.settings.creation.names?.portraits ?? {}).forEach((p) => check('universe.yaml', `settings.creation.names.portraits[${p}]`, p));
  check('universe.yaml', 'settings.creation.custom.image', universe.settings.creation.custom?.image);
  universe.settings.creation.custom?.portraits.forEach((p, i) => check('universe.yaml', `settings.creation.custom.portraits[${i}]`, p));
  universe.enemies.forEach((e, i) => check('enemies.yaml', `enemies[${i}].image`, e.image));
  universe.enemies.forEach((e, i) => {
    check('enemies.yaml', `enemies[${i}].remains.image`, e.remains?.image);
    check('enemies.yaml', `enemies[${i}].remains.closeup`, e.remains?.closeup);
    e.remains?.clues.forEach((c) => check('enemies.yaml', `enemies[${i}].remains.clues.${c.id}.image`, c.image));
    check('enemies.yaml', `enemies[${i}].remains.bound.image`, e.remains?.bound?.image);
    check('enemies.yaml', `enemies[${i}].remains.bound.closeup`, e.remains?.bound?.closeup);
    for (const [key, g] of Object.entries(e.remains?.grounds ?? {})) {
      check('enemies.yaml', `enemies[${i}].remains.grounds.${key}.closeup`, g.closeup);
      check('enemies.yaml', `enemies[${i}].remains.grounds.${key}.boundCloseup`, g.boundCloseup);
      for (const [clue, image] of Object.entries(g.clues)) check('enemies.yaml', `enemies[${i}].remains.grounds.${key}.clues.${clue}`, image);
    }
  });
  universe.items.forEach((it, i) => check('items.yaml', `items[${i}].image`, it.image));
  universe.items.forEach((it, i) => check('items.yaml', `items[${i}].scene`, it.scene));
  universe.attributes.forEach((a, i) => check('attributes.yaml', `attributes[${i}].icon`, a.icon));
  universe.attributes.forEach((a, i) => check('attributes.yaml', `attributes[${i}].scene`, a.scene));
  universe.skills.forEach((s, i) => check('skills.yaml', `skills[${i}].icon`, s.icon));
  universe.skills.forEach((s, i) => check('skills.yaml', `skills[${i}].scene`, s.scene));
  universe.conditions.forEach((c, i) => check('conditions.yaml', `conditions[${i}].icon`, c.icon));
  universe.perks.forEach((p, i) => check('perks.yaml', `perks[${i}].scene`, p.scene));
  universe.backgrounds.forEach((b, i) => check('backgrounds.yaml', `backgrounds[${i}].icon`, b.icon));
  universe.backgrounds.forEach((b, i) => check('backgrounds.yaml', `backgrounds[${i}].scene`, b.scene));
  for (const pool of ['title', 'settings'] as const) {
    universe.scenes?.[pool].forEach((s, i) => check('universe.yaml', `scenes.${pool}[${i}].image`, s.image));
  }
  for (const slot of ['hand', 'ranged', 'armor'] as const) check('universe.yaml', `slotIcons.${slot}`, universe.slotIcons?.[slot]);
  for (const mark of ['clue', 'area'] as const) check('universe.yaml', `hotspotMarks.${mark}`, universe.hotspotMarks?.[mark]);
  for (const card of ['newCampaign', 'saves'] as const) check('universe.yaml', `scenes.${card}.image`, universe.scenes?.[card]?.image);
  return issues;
}

export function gameAssetIssues(game: GameManifest, dir: string): Issue[] {
  const issues: Issue[] = [];
  game.scenes.picker.forEach((s, i) => {
    if (!existsSync(join(dir, s.image))) issues.push({ level: 'warning', file: 'game.yaml', path: `scenes.picker[${i}].image`, message: `image file not found: ${s.image}` });
  });
  return issues;
}

export function scenarioAssetIssues(scenario: Scenario, dir: string): Issue[] {
  const issues: Issue[] = [];
  const check = (file: string, path: string, asset: string | undefined) => {
    if (asset !== undefined && !existsSync(join(dir, asset))) issues.push({ level: 'warning', file, path, message: `image file not found: ${asset}` });
  };
  check('scenario.yaml', 'cover', scenario.cover);
  scenario.acts.forEach((a, i) => check('scenario.yaml', `acts[${i}].map`, a.map));
  scenario.endings.forEach((e, i) => check('scenario.yaml', `endings[${i}].image`, e.image));
  scenario.locations.forEach((l) => check('locations/*.yaml', `${l.id}.image`, l.image));
  scenario.locations.forEach((l) => l.imageVariants.forEach((v, i) => check('locations/*.yaml', `${l.id}.imageVariants[${i}].image`, v.image)));
  scenario.locations.forEach((l) => l.areas.forEach((a) => check('locations/*.yaml', `${l.id}.areas.${a.id}.image`, a.image)));
  scenario.locations.forEach((l) => l.clues.forEach((c) => check('locations/*.yaml', `${l.id}.clues.${c.id}.image`, c.image)));
  scenario.combats.forEach((c) => c.enemies.forEach((g) => g.remains?.clues.forEach((k) => check('combats/*.yaml', `${c.id}.enemies.${g.enemy}.remains.clues.${k.id}.image`, k.image))));
  scenario.dialogues.forEach((d) => check('dialogues/*.yaml', `${d.id}.npc.portrait`, d.npc.portrait));
  scenario.merchants.forEach((m) => check('merchants/*.yaml', `${m.id}.npc.portrait`, m.npc.portrait));
  return issues;
}
