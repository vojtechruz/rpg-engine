import type { Check } from '../common/check.js';
import type { Condition } from '../common/condition.js';
import type { Effect } from '../common/effect.js';
import type { Interaction } from '../scenario/interaction.js';
import type { Scenario } from '../scenario/scenario.js';
import type { Universe } from '../universe/universe.js';

export interface Located<T> {
  path: string;
  value: T;
}

/** Every effect, condition and check in a piece of content, with its path. */
export interface ContentNodes {
  effects: Located<Effect>[];
  conditions: Located<Condition>[];
  checks: Located<Check>[];
}

function empty(): ContentNodes {
  return { effects: [], conditions: [], checks: [] };
}

function addEffects(out: ContentNodes, path: string, effects: Effect[] | undefined): void {
  effects?.forEach((e, i) => out.effects.push({ path: `${path}[${i}]`, value: e }));
}

function addCondition(out: ContentNodes, path: string, c: Condition | undefined): void {
  if (c) out.conditions.push({ path, value: c });
}

function addCheck(out: ContentNodes, path: string, check: Check | undefined): void {
  if (!check) return;
  out.checks.push({ path, value: check });
  for (const [degree, outcome] of Object.entries(check.outcomes)) {
    addEffects(out, `${path}.outcomes.${degree}.effects`, outcome?.effects);
  }
}

export function addInteraction(out: ContentNodes, path: string, it: Interaction): void {
  switch (it.type) {
    case 'describe':
      addEffects(out, `${path}.effects`, it.effects);
      break;
    case 'check':
      addCheck(out, `${path}.check`, it.check);
      break;
    case 'choice':
      it.options.forEach((o, i) => {
        const p = `${path}.options[${i}]`;
        addCondition(out, `${p}.condition`, o.condition);
        addCheck(out, `${p}.check`, o.check);
        addEffects(out, `${p}.effects`, o.effects);
      });
      break;
    case 'dialogue':
    case 'combat':
    case 'trade':
      break;
  }
}

/** Flattens the atoms of a condition tree, depth first. */
export function conditionAtoms(c: Condition): Condition[] {
  if ('all' in c) return c.all.flatMap(conditionAtoms);
  if ('any' in c) return c.any.flatMap(conditionAtoms);
  if ('not' in c) return conditionAtoms(c.not);
  return [c];
}

export function collectScenarioNodes(s: Scenario): ContentNodes {
  const out = empty();
  s.locations.forEach((loc, li) => {
    const lp = `locations[${li}]`;
    addCondition(out, `${lp}.discoveredIf`, loc.discoveredIf);
    addEffects(out, `${lp}.onFirstEnter`, loc.onFirstEnter);
    addEffects(out, `${lp}.onEnter`, loc.onEnter);
    addCheck(out, `${lp}.entryCheck`, loc.entryCheck);
    loc.exits.forEach((e, ei) => addCondition(out, `${lp}.exits[${ei}].condition`, e.condition));
    loc.areas.forEach((a, ai) => addCondition(out, `${lp}.areas[${ai}].visibleIf`, a.visibleIf));
    loc.clues.forEach((c, ci) => {
      const cp = `${lp}.clues[${ci}]`;
      addCondition(out, `${cp}.visibleIf`, c.visibleIf);
      addInteraction(out, `${cp}.interaction`, c.interaction);
    });
  });
  s.acts.forEach((a, ai) => {
    addEffects(out, `acts[${ai}].onDeadline`, a.onDeadline);
    addEffects(out, `acts[${ai}].onComplete`, a.onComplete);
    a.next.forEach((b, bi) => addCondition(out, `acts[${ai}].next[${bi}].condition`, b.condition));
  });
  s.timedEvents.forEach((t, ti) => {
    addCondition(out, `timedEvents[${ti}].condition`, t.condition);
    addEffects(out, `timedEvents[${ti}].effects`, t.effects);
  });
  s.endings.forEach((e, ei) => addEffects(out, `endings[${ei}].effects`, e.effects));
  s.dialogues.forEach((d, di) => {
    d.nodes.forEach((n, ni) => {
      const np = `dialogues[${di}].nodes[${ni}]`;
      addEffects(out, `${np}.effects`, n.effects);
      n.options.forEach((o, oi) => {
        addCondition(out, `${np}.options[${oi}].condition`, o.condition);
        addCheck(out, `${np}.options[${oi}].check`, o.check);
        addEffects(out, `${np}.options[${oi}].effects`, o.effects);
      });
    });
  });
  s.combats.forEach((c, ci) => {
    addEffects(out, `combats[${ci}].onVictory`, c.onVictory);
    addEffects(out, `combats[${ci}].onDefeat`, c.onDefeat);
    addEffects(out, `combats[${ci}].onFlee`, c.onFlee);
  });
  return out;
}

export function collectUniverseNodes(u: Universe): ContentNodes {
  const out = empty();
  u.abilities.forEach((a, i) => addEffects(out, `abilities[${i}].effects`, a.effects));
  u.perks.forEach((p, i) => {
    addCondition(out, `perks[${i}].requirement`, p.requirement);
    addEffects(out, `perks[${i}].effects`, p.effects);
    p.modifiers.forEach((m, mi) => addCondition(out, `perks[${i}].modifiers[${mi}].when`, m.when));
  });
  u.conditions.forEach((c, i) => c.modifiers.forEach((m, mi) => addCondition(out, `conditions[${i}].modifiers[${mi}].when`, m.when)));
  u.items.forEach((it, i) => {
    addEffects(out, `items[${i}].consumable.effects`, it.consumable?.effects);
    it.modifiers.forEach((m, mi) => addCondition(out, `items[${i}].modifiers[${mi}].when`, m.when));
  });
  u.events.forEach((e, i) => {
    addCondition(out, `events[${i}].condition`, e.condition);
    addInteraction(out, `events[${i}].interaction`, e.interaction);
  });
  return out;
}
