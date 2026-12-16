import { bracketGroups } from '../common/text.js';
import type { Scenario } from '../scenario/scenario.js';
import type { Universe } from '../universe/universe.js';
import type { Issue } from './issues.js';
import { collectScenarioNodes } from './walk.js';

/**
 * Playability rules that go beyond shape and references. Warnings, not errors:
 * a scenario author may break them on purpose.
 */
export function lintScenario(u: Universe, s: Scenario, file = 'scenario'): Issue[] {
  const issues: Issue[] = [];
  const warn = (path: string, message: string) => issues.push({ level: 'warning', file, path, message });
  const nodes = collectScenarioNodes(s);
  const byId = new Map(s.locations.map((l) => [l.id, l]));

  // A look that comes up short tells the plain view; without one the player reads a stock line.
  s.locations.forEach((l, li) =>
    l.clues.forEach((c, ci) => {
      if (c.notice && !c.notice.missedText) warn(`locations[${li}].clues[${ci}].notice`, 'a notice roll should say what a failed look shows (missedText)');
    }),
  );

  // Blocking obstacles need at least two different ways through.
  s.locations.forEach((l, li) =>
    l.clues.forEach((c, ci) => {
      if (!c.blocksProgress) return;
      const path = `locations[${li}].clues[${ci}]`;
      if (c.notice && c.retryIf === undefined) warn(path, 'a clue that blocks progress should not hide behind a notice roll: a missed look would close the case');
      if (c.interaction.type !== 'choice') {
        warn(path, 'a clue that blocks progress should be a choice with at least two options');
      } else if (c.interaction.options.length < 2) {
        warn(path, 'a clue that blocks progress needs at least two options');
      }
    }),
  );

  // Every goal must be achievable by some effect in the scenario.
  const progressed = new Set(nodes.effects.filter((e) => e.value.type === 'progressGoal').map((e) => (e.value as { goal: string }).goal));
  const flagsSet = new Set(nodes.effects.filter((e) => e.value.type === 'setFlag').map((e) => (e.value as { flag: string }).flag));
  s.acts.forEach((a, ai) =>
    a.goals.forEach((g, gi) => {
      const path = `acts[${ai}].goals[${gi}]`;
      if (g.type === 'counter' && !progressed.has(g.id)) warn(path, `no effect progresses goal "${g.id}"`);
      if (g.type === 'flag' && !flagsSet.has(g.flag)) warn(path, `no effect sets flag "${g.flag}" required by goal "${g.id}"`);
    }),
  );

  // Place / room structure.
  s.locations.forEach((l, li) => {
    const path = `locations[${li}]`;
    if (l.kind === 'room' && !l.parent) warn(path, 'a room should have a parent place');
    if (l.kind === 'place' && l.parent) warn(path, 'a place should not have a parent');
    if (l.parent && byId.get(l.parent)?.kind !== 'place') warn(`${path}.parent`, 'parent must be a place');
  });
  s.acts.forEach((a, ai) =>
    a.locations.forEach((id, i) => {
      if (byId.get(id)?.kind === 'room') warn(`acts[${ai}].locations[${i}]`, 'act locations should be places, rooms follow their place');
    }),
  );

  // The start location must be available in the first act.
  const first = s.acts[0];
  if (first) {
    const start = byId.get(s.startLocation);
    const startPlace = start?.kind === 'place' ? start.id : start?.parent;
    if (startPlace && !first.locations.includes(startPlace)) warn('startLocation', 'start location is not available in the first act');
  }

  // Reachability from the start, ignoring conditions.
  const reachable = new Set<string>();
  const queue = [s.startLocation];
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    const loc = byId.get(id);
    if (!loc) continue;
    loc.exits.forEach((e) => queue.push(e.to));
    if (loc.parent) queue.push(loc.parent);
    s.locations.filter((x) => x.parent === id).forEach((x) => queue.push(x.id));
  }
  // Places on an act map are mutually reachable by fast travel.
  s.acts.forEach((a) => {
    if (a.locations.some((id) => reachable.has(id))) a.locations.forEach((id) => queue.push(id));
  });
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    const loc = byId.get(id);
    loc?.exits.forEach((e) => queue.push(e.to));
    s.locations.filter((x) => x.parent === id).forEach((x) => queue.push(x.id));
  }
  s.locations.forEach((l, li) => {
    if (!reachable.has(l.id)) warn(`locations[${li}]`, `location "${l.id}" is not reachable from the start`);
  });

  // The scenario must be able to end.
  const ends = nodes.effects.some((e) => e.value.type === 'endScenario');
  if (!ends) warn('acts', 'no effect ends the scenario (endScenario)');

  // Odds bands count must match if given.
  if (u.settings.oddsBands && (u.settings.oddsBands.length < 3 || u.settings.oddsBands.length > 5)) {
    warn('settings.oddsBands', 'odds bands should have 3 to 5 labels');
  }
  // Square brackets in a text are audio tags; anything else in them is shown and read as written.
  const texts = (value: unknown, path: string): void => {
    if (typeof value === 'string') {
      for (const g of bracketGroups(value)) {
        if (!g.tag) warn(path, `"[${g.body}]" is not an audio tag (lowercase English words and spaces only, e.g. [laughs softly]); it will be shown and read as written`);
        else if (g.stageDirection) warn(path, `"[${g.body}]" says what the speaker does, not how the line sounds; voices do not perform it`);
      }
    } else if (Array.isArray(value)) {
      value.forEach((v, i) => texts(v, `${path}[${i}]`));
    } else if (value !== null && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) texts(v, path === '' ? k : `${path}.${k}`);
    }
  };
  texts(s, '');
  return issues;
}
