import type { Condition } from '../common/condition.js';
import type { Effect } from '../common/effect.js';
import type { Scenario } from '../scenario/scenario.js';
import type { Universe } from '../universe/universe.js';
import { itemSlot, type EquipSlot } from '../universe/entities.js';
import type { Issue } from './issues.js';
import { collectScenarioNodes, collectUniverseNodes, conditionAtoms, type ContentNodes } from './walk.js';

/** Id sets of everything that can be referenced. */
export interface RefIndex {
  attributes: Set<string>;
  skills: Set<string>;
  skillGroups: Set<string>;
  resources: Set<string>;
  conditions: Set<string>;
  abilities: Set<string>;
  perks: Set<string>;
  backgrounds: Set<string>;
  items: Set<string>;
  enemies: Set<string>;
  archetypes: Set<string>;
  events: Set<string>;
  locations: Set<string>;
  clues: Set<string>;
  goals: Set<string>;
  acts: Set<string>;
  endings: Set<string>;
  dialogues: Set<string>;
  combats: Set<string>;
  merchants: Set<string>;
}

const ids = <T extends { id: string }>(xs: T[]): Set<string> => new Set(xs.map((x) => x.id));

export function indexUniverse(u: Universe): RefIndex {
  return {
    attributes: ids(u.attributes),
    skills: ids(u.skills),
    skillGroups: ids(u.skillGroups),
    resources: ids(u.resources),
    conditions: ids(u.conditions),
    abilities: ids(u.abilities),
    perks: ids(u.perks),
    backgrounds: ids(u.backgrounds),
    items: ids(u.items),
    enemies: ids(u.enemies),
    archetypes: ids(u.archetypes),
    events: ids(u.events),
    locations: new Set(),
    clues: new Set(),
    goals: new Set(),
    acts: new Set(),
    endings: new Set(),
    dialogues: new Set(),
    combats: new Set(),
    merchants: new Set(),
  };
}

export function indexScenario(base: RefIndex, s: Scenario): RefIndex {
  return {
    ...base,
    locations: ids(s.locations),
    clues: new Set(s.locations.flatMap((l) => l.clues.map((c) => c.id))),
    goals: new Set(s.acts.flatMap((a) => a.goals.map((g) => g.id))),
    acts: ids(s.acts),
    endings: ids(s.endings),
    dialogues: ids(s.dialogues),
    combats: ids(s.combats),
    merchants: ids(s.merchants),
  };
}

/** Worn items of an archetype or a kit: each must have a slot, and no slot may hold two. */
function wornTwice(u: Universe, items: readonly { item: string; equipped: boolean }[], path: string, file: string): Issue[] {
  const issues: Issue[] = [];
  const taken = new Map<EquipSlot, string>();
  items.forEach((it, ii) => {
    const item = u.items.find((x) => x.id === it.item);
    if (!it.equipped || !item) return;
    const slot = itemSlot(item);
    if (!slot) {
      issues.push({ level: 'error', file, path: `${path}[${ii}].equipped`, message: `"${it.item}" is not a weapon or armour and cannot be worn` });
      return;
    }
    const other = taken.get(slot);
    if (other !== undefined) issues.push({ level: 'error', file, path: `${path}[${ii}].equipped`, message: `"${it.item}" and "${other}" are both worn in the ${slot} slot` });
    else taken.set(slot, it.item);
  });
  return issues;
}

/**
 * Starting items of an archetype or a kit: several pieces only of a stackable item, and a worn
 * weapon that fires ammunition should come with some (a warning: an empty gun is a choice).
 */
function pieces(u: Universe, items: readonly { item: string; equipped: boolean; quantity: number }[], path: string, file: string): Issue[] {
  const issues: Issue[] = [];
  items.forEach((it, ii) => {
    const item = u.items.find((x) => x.id === it.item);
    if (!item) return;
    if (it.quantity > 1 && !item.stackable) issues.push({ level: 'error', file, path: `${path}[${ii}].quantity`, message: `"${it.item}" is not stackable, list it once per piece` });
    const fires = item.weapon?.ammo;
    if (fires !== undefined && !items.some((o) => u.items.find((x) => x.id === o.item)?.ammo?.type === fires)) {
      issues.push({ level: 'warning', file, path: `${path}[${ii}]`, message: `"${it.item}" starts without ammunition of type "${fires}"` });
    }
  });
  return issues;
}

class Checker {
  readonly issues: Issue[] = [];
  constructor(
    readonly file: string,
    private readonly idx: RefIndex,
  ) {}

  ref(path: string, kind: keyof RefIndex, id: string | undefined): void {
    if (id === undefined) return;
    if (!this.idx[kind].has(id)) {
      this.issues.push({ level: 'error', file: this.file, path, message: `unknown ${kind.replace(/s$/, '')} "${id}"` });
    }
  }

  skillOrAll(path: string, id: string): void {
    if (id !== 'all') this.ref(path, 'skills', id);
  }

  condition(path: string, c: Condition): void {
    for (const atom of conditionAtoms(c)) {
      if ('skill' in atom) this.ref(path, 'skills', atom.skill);
      else if ('attribute' in atom) this.ref(path, 'attributes', atom.attribute);
      else if ('resource' in atom) this.ref(path, 'resources', atom.resource);
      else if ('item' in atom) this.ref(path, 'items', atom.item);
      else if ('hasCondition' in atom) this.ref(path, 'conditions', atom.hasCondition);
      else if ('perk' in atom) this.ref(path, 'perks', atom.perk);
      else if ('background' in atom) this.ref(path, 'backgrounds', atom.background);
      else if ('clue' in atom) this.ref(path, 'clues', atom.clue);
      else if ('act' in atom) this.ref(path, 'acts', atom.act);
    }
  }

  effect(path: string, e: Effect): void {
    switch (e.type) {
      case 'changeResource': this.ref(path, 'resources', e.resource); break;
      case 'addItem':
      case 'removeItem': this.ref(path, 'items', e.item); break;
      case 'addCondition':
      case 'removeCondition': this.ref(path, 'conditions', e.condition); break;
      case 'revealClue':
      case 'resolveClue': this.ref(path, 'clues', e.clue); break;
      case 'progressGoal': this.ref(path, 'goals', e.goal); break;
      case 'moveTo': this.ref(path, 'locations', e.location); break;
      case 'startCombat': this.ref(path, 'combats', e.combat); break;
      case 'clearRemains': if (e.location !== undefined) this.ref(path, 'locations', e.location); break;
      case 'startDialogue': this.ref(path, 'dialogues', e.dialogue); break;
      case 'startTrade': this.ref(path, 'merchants', e.merchant); break;
      case 'endScenario': this.ref(path, 'endings', e.ending); break;
      default: break;
    }
  }

  nodes(n: ContentNodes): void {
    n.conditions.forEach((c) => this.condition(c.path, c.value));
    n.effects.forEach((e) => this.effect(e.path, e.value));
    n.checks.forEach((c) => this.ref(`${c.path}.skill`, 'skills', c.value.skill));
  }
}

/** Checks that every id the universe refers to exists inside the universe. */
export function validateUniverseRefs(u: Universe, file = 'universe'): Issue[] {
  const idx = indexUniverse(u);
  const ck = new Checker(file, idx);
  ck.ref('settings.primaryResource', 'resources', u.settings.primaryResource);
  ck.ref('settings.mentalResource', 'resources', u.settings.mentalResource);
  ck.ref('settings.carry.attribute', 'attributes', u.settings.carry.attribute);
  u.settings.carry.penalty.forEach((m, i) => ck.skillOrAll(`settings.carry.penalty[${i}].skill`, m.skill));
  u.skills.forEach((s, i) => {
    if (u.skillGroups.length > 0) ck.ref(`skills[${i}].group`, 'skillGroups', s.group);
    ck.ref(`skills[${i}].baseAttribute`, 'attributes', s.baseAttribute);
  });
  u.resources.forEach((r, i) => ck.ref(`resources[${i}].traumaCondition`, 'conditions', r.traumaCondition));
  u.conditions.forEach((c, i) => {
    c.modifiers.forEach((m, mi) => ck.skillOrAll(`conditions[${i}].modifiers[${mi}].skill`, m.skill));
    c.resourceMaxDelta.forEach((d, di) => ck.ref(`conditions[${i}].resourceMaxDelta[${di}].resource`, 'resources', d.resource));
  });
  u.abilities.forEach((a, i) => a.cost.forEach((c, ci) => ck.ref(`abilities[${i}].cost[${ci}].resource`, 'resources', c.resource)));
  u.perks.forEach((p, i) => {
    p.modifiers.forEach((m, mi) => ck.skillOrAll(`perks[${i}].modifiers[${mi}].skill`, m.skill));
    p.grantsAbilities.forEach((a, ai) => ck.ref(`perks[${i}].grantsAbilities[${ai}]`, 'abilities', a));
    p.resourceMaxDelta.forEach((d, di) => ck.ref(`perks[${i}].resourceMaxDelta[${di}].resource`, 'resources', d.resource));
  });
  u.backgrounds.forEach((b, i) => {
    Object.keys(b.attributes).forEach((k) => ck.ref(`backgrounds[${i}].attributes.${k}`, 'attributes', k));
    Object.keys(b.skills).forEach((k) => ck.ref(`backgrounds[${i}].skills.${k}`, 'skills', k));
    b.perks.forEach((p, pi) => ck.ref(`backgrounds[${i}].perks[${pi}]`, 'perks', p));
    b.abilities.forEach((a, ai) => ck.ref(`backgrounds[${i}].abilities[${ai}]`, 'abilities', a));
    b.resourceMaxDelta.forEach((d, di) => ck.ref(`backgrounds[${i}].resourceMaxDelta[${di}].resource`, 'resources', d.resource));
    b.items.forEach((it, ii) => ck.ref(`backgrounds[${i}].items[${ii}].item`, 'items', it.item));
    ck.issues.push(...pieces(u, b.items, `backgrounds[${i}].items`, ck.file));
  });
  u.items.forEach((it, i) => {
    ck.ref(`items[${i}].weapon.skill`, 'skills', it.weapon?.skill);
    it.modifiers.forEach((m, mi) => ck.skillOrAll(`items[${i}].modifiers[${mi}].skill`, m.skill));
  });
  u.enemies.forEach((e, i) => {
    e.attacks.forEach((a, ai) => {
      ck.ref(`enemies[${i}].attacks[${ai}].resource`, 'resources', a.resource);
      ck.ref(`enemies[${i}].attacks[${ai}].inflicts`, 'conditions', a.inflicts);
      ck.ref(`enemies[${i}].attacks[${ai}].ammo.item`, 'items', a.ammo?.item);
    });
    e.loot.forEach((l, li) => ck.ref(`enemies[${i}].loot[${li}].item`, 'items', l.item));
  });
  u.items.forEach((it, i) => {
    const at = `items[${i}]`;
    if (it.ammo && !it.stackable) ck.issues.push({ level: 'error', file: ck.file, path: `${at}.stackable`, message: `"${it.id}" is ammunition, so it must be stackable` });
    if (it.packOf > 1 && !it.stackable) ck.issues.push({ level: 'error', file: ck.file, path: `${at}.packOf`, message: `"${it.id}" comes in packs, so it must be stackable` });
    const fires = it.weapon?.ammo;
    if (it.weapon?.ammoMax !== undefined && fires === undefined) {
      ck.issues.push({ level: 'error', file: ck.file, path: `${at}.weapon.ammoMax`, message: `"${it.id}" holds rounds, so it needs weapon.ammo` });
    }
    if (fires !== undefined && !u.items.some((x) => x.ammo?.type === fires)) {
      ck.issues.push({ level: 'error', file: ck.file, path: `${at}.weapon.ammo`, message: `no item is ammunition of type "${fires}"` });
    }
    if (!itemSlot(it) && it.modifiers.some((m) => !m.carried)) {
      ck.issues.push({ level: 'error', file: ck.file, path: `items[${i}].modifiers`, message: `"${it.id}" is only carried, so its modifiers need carried: true` });
    }
  });
  const custom = u.settings.creation.custom;
  if (custom) {
    Object.keys(custom.skills).forEach((k) => ck.ref(`settings.creation.custom.skills.${k}`, 'skills', k));
    Object.keys(custom.resources).forEach((k) => ck.ref(`settings.creation.custom.resources.${k}`, 'resources', k));
    custom.perks.forEach((p, pi) => ck.ref(`settings.creation.custom.perks[${pi}]`, 'perks', p));
    custom.backgrounds.forEach((b, bi) => ck.ref(`settings.creation.custom.backgrounds[${bi}]`, 'backgrounds', b));
  }
  u.archetypes.forEach((a, i) => {
    Object.keys(a.attributes).forEach((k) => ck.ref(`archetypes[${i}].attributes.${k}`, 'attributes', k));
    Object.keys(a.skills).forEach((k) => ck.ref(`archetypes[${i}].skills.${k}`, 'skills', k));
    Object.keys(a.resources).forEach((k) => ck.ref(`archetypes[${i}].resources.${k}`, 'resources', k));
    a.perks.forEach((p, pi) => ck.ref(`archetypes[${i}].perks[${pi}]`, 'perks', p));
    ck.ref(`archetypes[${i}].background`, 'backgrounds', a.background);
    if (a.background !== undefined) {
      // A filled-in sheet of the custom character: it may hold only what such a sheet can.
      const at = `archetypes[${i}]`;
      const no = (path: string, message: string) => ck.issues.push({ level: 'error', file: ck.file, path: `${at}.${path}`, message: `"${a.id}" has a background, so ${message}` });
      if (!custom) no('background', 'the universe needs settings.creation.custom');
      else {
        if (!custom.backgrounds.includes(a.background)) no('background', `it must be one of settings.creation.custom.backgrounds`);
        a.perks.forEach((p, pi) => {
          if (!custom.perks.includes(p)) no(`perks[${pi}]`, `"${p}" must be one of settings.creation.custom.perks`);
        });
      }
      if (a.abilities.length > 0) no('abilities', 'its abilities come from the background and the perks');
      if (Object.keys(a.resources).length > 0) no('resources', 'its resource maxima come from the background and the perks');
      if (a.kits.length > 0) no('kits', 'its equipment is bought, not picked as a kit');
      if (a.money > 0) no('money', 'its money is what the starting money leaves');
      a.items.forEach((it, ii) => {
        const item = u.items.find((x) => x.id === it.item);
        if (item && (!item.buyableAtStart || item.price === undefined)) no(`items[${ii}].item`, `"${it.item}" must be buyable at the start`);
      });
    }
    a.abilities.forEach((ab, ai) => ck.ref(`archetypes[${i}].abilities[${ai}]`, 'abilities', ab));
    a.items.forEach((it, ii) => ck.ref(`archetypes[${i}].items[${ii}].item`, 'items', it.item));
    a.kits.forEach((kit, ki) => kit.items.forEach((it, ii) => ck.ref(`archetypes[${i}].kits[${ki}].items[${ii}].item`, 'items', it.item)));
    ck.issues.push(...wornTwice(u, a.items, `archetypes[${i}].items`, ck.file));
    ck.issues.push(...pieces(u, a.items, `archetypes[${i}].items`, ck.file));
    a.kits.forEach((kit, ki) => ck.issues.push(...pieces(u, kit.items, `archetypes[${i}].kits[${ki}].items`, ck.file)));
    a.kits.forEach((kit, ki) => ck.issues.push(...wornTwice(u, kit.items, `archetypes[${i}].kits[${ki}].items`, ck.file)));
  });
  ck.nodes(collectUniverseNodes(u));
  return ck.issues;
}

/** Checks that every id the scenario refers to exists in the universe or the scenario. */
export function validateScenarioRefs(u: Universe, s: Scenario, file = 'scenario'): Issue[] {
  const idx = indexScenario(indexUniverse(u), s);
  const ck = new Checker(file, idx);
  if (s.universe !== u.id) {
    ck.issues.push({ level: 'error', file, path: 'universe', message: `scenario targets universe "${s.universe}" but "${u.id}" was given` });
  }
  ck.ref('startLocation', 'locations', s.startLocation);
  s.locations.forEach((l, i) => {
    ck.ref(`locations[${i}].parent`, 'locations', l.parent);
    l.exits.forEach((e, ei) => ck.ref(`locations[${i}].exits[${ei}].to`, 'locations', e.to));
    const areas = new Set<string>();
    l.areas.forEach((a, ai) => {
      if (areas.has(a.id)) ck.issues.push({ level: 'error', file, path: `locations[${i}].areas[${ai}].id`, message: `duplicate area "${a.id}"` });
      areas.add(a.id);
    });
    l.clues.forEach((c, ci) => {
      if (c.area !== undefined && !areas.has(c.area)) {
        ck.issues.push({ level: 'error', file, path: `locations[${i}].clues[${ci}].area`, message: `unknown area "${c.area}" in location "${l.id}"` });
      }
      ck.ref(`locations[${i}].clues[${ci}].notice.skill`, 'skills', c.notice?.skill);
      if (c.interaction.type === 'dialogue') ck.ref(`locations[${i}].clues[${ci}].interaction.dialogue`, 'dialogues', c.interaction.dialogue);
      if (c.interaction.type === 'combat') ck.ref(`locations[${i}].clues[${ci}].interaction.combat`, 'combats', c.interaction.combat);
      if (c.interaction.type === 'trade') ck.ref(`locations[${i}].clues[${ci}].interaction.merchant`, 'merchants', c.interaction.merchant);
    });
  });
  s.acts.forEach((a, i) => {
    a.locations.forEach((l, li) => ck.ref(`acts[${i}].locations[${li}]`, 'locations', l));
    a.goals.forEach((g, gi) => {
      if (g.type === 'reach') ck.ref(`acts[${i}].goals[${gi}].location`, 'locations', g.location);
    });
    a.next.forEach((b, bi) => ck.ref(`acts[${i}].next[${bi}].act`, 'acts', b.act));
  });
  s.dialogues.forEach((d, i) => {
    const nodeIds = new Set(d.nodes.map((n) => n.id));
    const node = (path: string, id: string | undefined) => {
      if (id !== undefined && id !== 'end' && !nodeIds.has(id)) {
        ck.issues.push({ level: 'error', file, path, message: `unknown dialogue node "${id}"` });
      }
    };
    node(`dialogues[${i}].start`, d.start);
    d.nodes.forEach((n, ni) =>
      n.options.forEach((o, oi) => {
        node(`dialogues[${i}].nodes[${ni}].options[${oi}].next`, o.next);
        node(`dialogues[${i}].nodes[${ni}].options[${oi}].nextOnFailure`, o.nextOnFailure);
        ck.ref(`dialogues[${i}].nodes[${ni}].options[${oi}].trade`, 'merchants', o.trade);
      }),
    );
  });
  s.combats.forEach((c, i) => c.enemies.forEach((e, ei) => ck.ref(`combats[${i}].enemies[${ei}].enemy`, 'enemies', e.enemy)));
  s.combats.forEach((c, i) => c.enemies.forEach((e, ei) => { if (e.remains?.interrogation !== undefined) ck.ref(`combats[${i}].enemies[${ei}].remains.interrogation`, 'dialogues', e.remains.interrogation); }));
  s.merchants.forEach((m, i) => m.sells.forEach((g, gi) => ck.ref(`merchants[${i}].sells[${gi}].item`, 'items', g.item)));
  s.events.include.forEach((e, i) => ck.ref(`events.include[${i}]`, 'events', e));
  s.events.exclude.forEach((e, i) => ck.ref(`events.exclude[${i}]`, 'events', e));
  ck.nodes(collectScenarioNodes(s));
  return ck.issues;
}
