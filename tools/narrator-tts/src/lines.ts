import type { Check, Effect, LocalizedAsset, LocalizedText, Scenario } from '@rpg-engine/content-schema';

/** A step from an owner node (a location, act, …) down to the object holding the audio field. */
export type PathStep = string | number | { id: string };

export type SiteKind = 'location' | 'entry' | 'clue' | 'act' | 'event' | 'ending' | 'dialogue' | 'combat' | 'effect';

/** One narrator line in a scenario and where its audio path lives in the content. */
export interface NarrationSite {
  /** Stable, id-based key the file name derives from, e.g. `location/hallway`, `clue/desk-drawer/success`. */
  key: string;
  kind: SiteKind;
  text: LocalizedText;
  /** The audio the content currently names, if any: one path, or one per language. */
  audio: LocalizedAsset | undefined;
  /** Where the owner node lives: a top-level scenario collection and the owner's id. */
  owner: { collection: 'locations' | 'acts' | 'timedEvents' | 'endings' | 'dialogues' | 'combats'; id: string };
  /** Steps from the owner node to the object that holds the audio field. */
  path: PathStep[];
  /** Name of the audio field on that object. */
  field: 'audio' | 'narration';
}

type Owner = NarrationSite['owner'];

/**
 * Every line the narrator reads in a scenario, in content order: location
 * narrations, act intros, timed-event and ending texts, check outcomes with a
 * `narration` field, and `narrate` effects wherever effects appear. NPC lines
 * in dialogues are not the narrator's and are left out.
 */
export function collectNarration(scenario: Scenario): NarrationSite[] {
  const out: NarrationSite[] = [];
  const add = (site: NarrationSite) => out.push(site);

  const effects = (owner: Owner, keyBase: string, path: PathStep[], list: Effect[] | undefined) => {
    list?.forEach((e, i) => {
      if (e.type !== 'narrate') return;
      add({ key: `${keyBase}/${i}`, kind: 'effect', text: e.text, audio: e.audio, owner, path: [...path, i], field: 'audio' });
    });
  };
  const check = (owner: Owner, keyBase: string, path: PathStep[], c: Check | undefined, kind: SiteKind) => {
    if (!c) return;
    for (const degree of ['critical', 'success', 'partial', 'failure', 'fumble'] as const) {
      const o = c.outcomes[degree];
      if (!o) continue;
      const p = [...path, 'outcomes', degree];
      if (o.text !== undefined) add({ key: `${keyBase}/${degree}`, kind, text: o.text, audio: o.narration, owner, path: p, field: 'narration' });
      effects(owner, `${keyBase}/${degree}/effects`, [...p, 'effects'], o.effects);
    }
  };

  for (const loc of scenario.locations) {
    const owner: Owner = { collection: 'locations', id: loc.id };
    const base = `location/${loc.id}`;
    if (loc.narration) add({ key: base, kind: 'location', text: loc.narration.text, audio: loc.narration.audio, owner, path: ['narration'], field: 'audio' });
    effects(owner, `${base}/on-first-enter`, ['onFirstEnter'], loc.onFirstEnter);
    effects(owner, `${base}/on-enter`, ['onEnter'], loc.onEnter);
    check(owner, `${base}/entry`, ['entryCheck'], loc.entryCheck, 'entry');
    for (const clue of loc.clues) {
      const cbase = `clue/${clue.id}`;
      const cpath: PathStep[] = ['clues', { id: clue.id }, 'interaction'];
      const it = clue.interaction;
      switch (it.type) {
        case 'describe':
          effects(owner, `${cbase}/effects`, [...cpath, 'effects'], it.effects);
          break;
        case 'check':
          check(owner, cbase, [...cpath, 'check'], it.check, 'clue');
          break;
        case 'choice':
          for (const o of it.options) {
            const obase = `${cbase}/${o.id}`;
            const opath: PathStep[] = [...cpath, 'options', { id: o.id }];
            check(owner, obase, [...opath, 'check'], o.check, 'clue');
            effects(owner, `${obase}/effects`, [...opath, 'effects'], o.effects);
          }
          break;
        case 'dialogue':
        case 'combat':
          break;
      }
    }
  }
  for (const act of scenario.acts) {
    const owner: Owner = { collection: 'acts', id: act.id };
    const base = `act/${act.id}`;
    if (act.intro) add({ key: `${base}/intro`, kind: 'act', text: act.intro.text, audio: act.intro.audio, owner, path: ['intro'], field: 'audio' });
    effects(owner, `${base}/on-complete`, ['onComplete'], act.onComplete);
    effects(owner, `${base}/on-deadline`, ['onDeadline'], act.onDeadline);
  }
  for (const ev of scenario.timedEvents) {
    const owner: Owner = { collection: 'timedEvents', id: ev.id };
    const base = `event/${ev.id}`;
    if (ev.text !== undefined) add({ key: base, kind: 'event', text: ev.text, audio: ev.narration, owner, path: [], field: 'narration' });
    effects(owner, `${base}/effects`, ['effects'], ev.effects);
  }
  for (const end of scenario.endings) {
    const owner: Owner = { collection: 'endings', id: end.id };
    const base = `ending/${end.id}`;
    add({ key: base, kind: 'ending', text: end.text, audio: end.narration, owner, path: [], field: 'narration' });
    effects(owner, `${base}/effects`, ['effects'], end.effects);
  }
  for (const d of scenario.dialogues) {
    const owner: Owner = { collection: 'dialogues', id: d.id };
    for (const n of d.nodes) {
      const nbase = `dialogue/${d.id}/${n.id}`;
      const npath: PathStep[] = ['nodes', { id: n.id }];
      effects(owner, `${nbase}/effects`, [...npath, 'effects'], n.effects);
      n.options.forEach((o, i) => {
        check(owner, `${nbase}/${i}`, [...npath, 'options', i, 'check'], o.check, 'dialogue');
        effects(owner, `${nbase}/${i}/effects`, [...npath, 'options', i, 'effects'], o.effects);
      });
    }
  }
  for (const c of scenario.combats) {
    const owner: Owner = { collection: 'combats', id: c.id };
    const base = `combat/${c.id}`;
    effects(owner, `${base}/on-victory`, ['onVictory'], c.onVictory);
    effects(owner, `${base}/on-defeat`, ['onDefeat'], c.onDefeat);
    effects(owner, `${base}/on-flee`, ['onFlee'], c.onFlee);
  }
  return out;
}

/** The file a line is generated into when the content names none: `audio/<lang>/<key>.<ext>`. */
export function derivedPath(key: string, lang: string, ext: string): string {
  return `audio/${lang}/${key.replace(/\//g, '-')}.${ext}`;
}
