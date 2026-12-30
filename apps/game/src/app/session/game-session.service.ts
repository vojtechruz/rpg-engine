import { Injectable, computed, inject, signal } from '@angular/core';
import type { Ending, LocalizedText, Location } from '@rpg-engine/content-schema';
import {
  EngineError,
  choose,
  clockView,
  createContext,
  deserializeState,
  serializeState,
  summarizeState,
  dialogueChoose,
  dialogueView,
  endDialogue,
  equip,
  goalsView,
  interact,
  casebook,
  locationView,
  mapView,
  optionsView,
  cluePreview,
  continueCampaign,
  nextScenario,
  combatAbility,
  combatAttack,
  combatEnemyTurn,
  combatFlee,
  combatGuard,
  combatReload,
  combatUseItem,
  combatView,
  findClue,
  useAbility,
  start,
  travel,
  useItem,
  leaveTrade,
  trade,
  tradeQuote,
  tradeView,
  type TradeBasket,
  fightBackdrop,
  locationImage,
  dropItem,
  giveItem,
  settleEquipment,
  type ActionResult,
  type EngineContext,
  type GameState,
  type LogEntry,
  type PartyMember,
} from '@rpg-engine/core';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { UiTextService } from '../i18n/ui-text.service';
import { ROLL_MS, rollPlays } from './roll-timing';
import { NarratorService, linesAfterAction, type NarrationLine } from '../narrator/narrator.service';
import { AUTOSAVE_ID, DEV_AUTOSAVE_ID, SaveService, type SaveRecord } from './save.service';

/**
 * Holds the engine context and the current game state as signals and exposes
 * the engine's actions as commands. Every command replaces the state with the
 * one the engine returns; the UI never mutates it.
 */
@Injectable({ providedIn: 'root' })
export class GameSessionService {
  private readonly content = inject(ContentService);
  private readonly saves = inject(SaveService);
  private readonly narrator = inject(NarratorService);
  private readonly ui = inject(UiTextService);

  readonly ctx = signal<EngineContext | undefined>(undefined);
  readonly state = signal<GameState | undefined>(undefined);
  /** Log entries the last command produced; the UI shows them as the result of what the player just did. */
  readonly lastEvents = signal<LogEntry[]>([]);
  /**
   * How the last fight ended, while its screen is up (06 "After the fight"): set when a fight ends
   * without ending the scenario, dropped when the player goes back to the room. Not saved: a
   * reload lands in the room.
   */
  readonly aftermath = signal<Extract<LogEntry, { kind: 'aftermath' }> | undefined>(undefined);
  /** True while the needle of the last check is still moving. */
  readonly rolling = signal(false);
  readonly error = signal<string | undefined>(undefined);

  readonly running = computed(() => this.ctx() !== undefined && this.state() !== undefined);
  /**
   * The painting of the location the party stands in, as it looks now (`imageVariants`): the
   * thumbnail of a save and of "Back to the game", the backdrop of a fight and of its aftermath. The plain address, not the fingerprinted one: a save outlives the build it was made in.
   */
  readonly locationThumb = computed(() => {
    const ctx = this.ctx();
    const state = this.state();
    const dir = this.scenarioDir();
    const here = ctx && state ? ctx.locations.get(state.locationId) : undefined;
    const image = ctx && state && here ? locationImage(ctx, state, here) : undefined;
    return dir !== undefined && image !== undefined ? `content/${dir}/${image}` : undefined;
  });
  /** The painting behind the fight: the place without those fought, who stand on it as figures. */
  readonly fightBackdrop = computed(() => {
    const ctx = this.ctx();
    const state = this.state();
    const dir = this.scenarioDir();
    const here = ctx && state ? ctx.locations.get(state.locationId) : undefined;
    const image = ctx && state && here ? fightBackdrop(ctx, state, here) : undefined;
    return dir !== undefined && image !== undefined ? `content/${dir}/${image}` : undefined;
  });
  /**
   * The folder of the scenario the game plays. The content service's folder follows what the
   * menu browses (another campaign, another world), so the game keeps its own.
   */
  private readonly scenarioDir = signal<string | undefined>(undefined);
  readonly universe = computed(() => this.ctx()?.universe);
  readonly scenario = computed(() => this.ctx()?.scenario);
  readonly act = computed(() => {
    const ctx = this.ctx();
    const state = this.state();
    return ctx && state ? ctx.scenario.acts[state.actIndex] : undefined;
  });
  readonly location = computed<Location | undefined>(() => {
    const ctx = this.ctx();
    const state = this.state();
    return ctx && state ? ctx.locations.get(state.locationId) : undefined;
  });
  readonly place = computed<Location | undefined>(() => {
    const loc = this.location();
    const ctx = this.ctx();
    if (!loc || !ctx) return undefined;
    return loc.kind === 'place' ? loc : loc.parent !== undefined ? ctx.locations.get(loc.parent) : undefined;
  });
  readonly view = computed(() => this.derive((ctx, state) => locationView(ctx, state)));
  /** The places and clues the party knows of and what it has established (the casebook screen). */
  readonly casebook = computed(() => this.derive((ctx, state) => casebook(ctx, state)));
  readonly map = computed(() => this.derive((ctx, state) => mapView(ctx, state)) ?? []);
  readonly goals = computed(() => this.derive((ctx, state) => goalsView(ctx, state)) ?? []);
  readonly clock = computed(() => this.derive((ctx, state) => clockView(ctx, state)));
  readonly clockText = computed(() => {
    const c = this.clock();
    return c ? `${this.ui.t('common.day', { n: c.day })} · ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}` : '';
  });
  readonly dialogue = computed(() => this.derive((ctx, state) => dialogueView(ctx, state)));
  readonly pending = computed(() => this.state()?.pending);
  readonly trade = computed(() => this.derive((ctx, state) => tradeView(ctx, state)));
  readonly combatView = computed(() => this.derive((ctx, state) => combatView(ctx, state)));
  readonly inCombat = computed(() => this.state()?.combat !== undefined);
  readonly ending = computed<Ending | undefined>(() => {
    const ctx = this.ctx();
    const id = this.state()?.ending;
    return ctx && id !== undefined ? ctx.scenario.endings.find((e) => e.id === id) : undefined;
  });
  readonly log = computed(() => this.state()?.log ?? []);
  readonly party = computed(() => this.state()?.party ?? []);
  /** The campaign the running game belongs to, as loaded by the content service. */
  readonly campaign = computed(() => {
    const campaign = this.content.campaign();
    const id = this.state()?.campaignId;
    return campaign && id !== undefined && campaign.id === id ? campaign : undefined;
  });
  /** Where the campaign goes after the ending on screen; undefined while the scenario runs or when the campaign is over. */
  readonly nextStep = computed(() => {
    const campaign = this.campaign();
    if (!campaign || this.state()?.ending === undefined) return undefined;
    return this.derive((ctx, state) => nextScenario(campaign, ctx, state));
  });
  /** The scenario on screen ended and the campaign has nowhere else to go. */
  readonly campaignOver = computed(() => this.campaign() !== undefined && this.state()?.ending !== undefined && this.nextStep() === undefined);
  /** Scenarios finished before the current one. */
  readonly history = computed(() => this.state()?.history ?? []);

  /** Builds the engine context from the loaded content and starts a new game. */
  start(party: PartyMember[], seed?: string, dev = false): boolean {
    const universe = this.content.universe();
    const scenario = this.content.scenario();
    if (!universe || !scenario) return false;
    const ctx = createContext(universe, scenario);
    try {
      const campaignId = this.content.campaignId();
      const result = start(ctx, { party, seed, campaignId, partyRule: this.content.campaign()?.party });
      // A quick start is a developer game from its first autosave on.
      if (dev) result.state.dev ??= {};
      this.ctx.set(ctx);
      this.scenarioDir.set(this.content.scenarioDir());
      this.state.set(result.state);
      this.lastEvents.set(result.events);
      this.narrator.narrate(this.narration(result));
      this.error.set(undefined);
      void this.autosave();
      return true;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
      return false;
    }
  }

  /**
   * Moves a finished campaign scenario on to the next one: loads its content,
   * then carries the party over. The ending on screen decides the branch.
   */
  async continueCampaign(): Promise<boolean> {
    const step = this.nextStep();
    const previous = this.state();
    if (!step || !previous) return false;
    await this.content.loadScenario(step.scenario);
    const universe = this.content.universe();
    const scenario = this.content.scenario();
    if (!universe || !scenario || scenario.id !== step.scenario) {
      this.error.set(`could not load scenario ${step.scenario}`);
      return false;
    }
    const ctx = createContext(universe, scenario);
    try {
      const result = continueCampaign(ctx, previous, { rest: step.restBefore });
      this.ctx.set(ctx);
      this.scenarioDir.set(this.content.scenarioDir());
      this.state.set(result.state);
      this.lastEvents.set(result.events);
      this.narrator.narrate(this.narration(result));
      this.error.set(undefined);
      void this.autosave();
      return true;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
      return false;
    }
  }

  /** Builds the context for a saved state. The content must be the save's scenario. */
  private contextFor(state: GameState): EngineContext | undefined {
    const universe = this.content.universe();
    const scenario = this.content.scenario();
    if (!universe || !scenario) {
      this.error.set('content is not loaded yet');
      return undefined;
    }
    if (state.universeId !== universe.id || state.scenarioId !== scenario.id) {
      this.error.set(`the save is for ${state.universeId}/${state.scenarioId}, not the loaded scenario`);
      return undefined;
    }
    return createContext(universe, scenario);
  }

  /** Resumes a saved game. */
  load(record: SaveRecord): boolean {
    const ctx = this.contextFor(record.state);
    if (!ctx) return false;
    this.ctx.set(ctx);
    this.scenarioDir.set(this.content.scenarioDir());
    const state = structuredClone(record.state);
    settleEquipment(ctx, state);
    this.state.set(state);
    this.lastEvents.set([]);
    this.aftermath.set(undefined);
    this.narrator.stop();
    this.error.set(undefined);
    return true;
  }

  /** Writes the running game into a slot. */
  async save(id: string, label: string): Promise<boolean> {
    const ctx = this.ctx();
    const state = this.state();
    if (!ctx || !state) return false;
    const thumb = this.locationThumb();
    return this.saves.put({ id, label, savedAt: Date.now(), summary: summarizeState(ctx, state), state: structuredClone(state), ...(thumb ? { thumb } : {}) });
  }

  /**
   * Reads the result out. A check outside combat is an event (design bible 06): its needle plays
   * first, so the narrator and the story log wait for it; `rolling` tells the screen to hold the
   * new log lines back. A newer result, a load or a quit takes over: the held one is dropped.
   */
  private present(result: ActionResult): void {
    const waits = !this.inCombat() && rollPlays() && result.events.some((e) => e.kind === 'check');
    if (!waits) {
      this.rolling.set(false);
      this.narrator.narrate(this.narration(result));
      return;
    }
    this.narrator.stop();
    this.rolling.set(true);
    setTimeout(() => {
      if (this.lastEvents() !== result.events) return;
      this.rolling.set(false);
      this.narrator.narrate(this.narration(result));
    }, ROLL_MS);
  }

  /** What the narrator reads after an action: narration lines, and the ending text when the scenario just ended. */
  private narration(result: ActionResult): NarrationLine[] {
    return linesAfterAction(result.events, result.state.ending, this.ctx()?.scenario.endings ?? []);
  }

  /** A game the developer console touched autosaves apart, so it never replaces the player's autosave. */
  private autosave(): Promise<boolean> {
    return this.state()?.dev ? this.save(DEV_AUTOSAVE_ID, 'Dev autosave') : this.save(AUTOSAVE_ID, 'Autosave');
  }

  /** The running game as a downloadable JSON file. */
  exportText(): string | undefined {
    const state = this.state();
    return state ? serializeState(state) : undefined;
  }

  /** Loads a game from exported JSON. */
  importText(text: string): boolean {
    const universe = this.content.universe();
    const scenario = this.content.scenario();
    if (!universe || !scenario) {
      this.error.set('content is not loaded yet');
      return false;
    }
    try {
      const ctx = createContext(universe, scenario);
      const state = deserializeState(ctx, text);
      this.ctx.set(ctx);
      this.scenarioDir.set(this.content.scenarioDir());
      this.state.set(state);
      this.lastEvents.set([]);
      this.aftermath.set(undefined);
    this.narrator.stop();
      this.error.set(undefined);
      void this.autosave();
      return true;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
      return false;
    }
  }

  quit(): void {
    this.ctx.set(undefined);
    this.state.set(undefined);
    this.lastEvents.set([]);
    this.aftermath.set(undefined);
    this.narrator.stop();
  }

  travel(to: string): boolean {
    return this.run((ctx, state) => travel(ctx, state, to));
  }

  /**
   * Route from the current location to a place on the map: through the rooms
   * of the current building to its exit, then the place's own exit. Each step
   * is a separate travel action, so time passes and events can happen.
   */
  routeToPlace(placeId: string): string[] | undefined {
    const ctx = this.ctx();
    const state = this.state();
    const here = this.location();
    const place = this.place();
    if (!ctx || !state || !here || !place || place.id === placeId) return undefined;
    if (!place.exits.some((e) => e.to === placeId)) return undefined;
    if (here.kind === 'place') return [placeId];
    // Breadth-first search over open exits inside the building.
    const prev = new Map<string, string>([[here.id, here.id]]);
    const queue = [here.id];
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (id === place.id) break;
      const loc = ctx.locations.get(id);
      for (const exit of loc?.exits ?? []) {
        if (prev.has(exit.to)) continue;
        const target = ctx.locations.get(exit.to);
        if (!target || (target.id !== place.id && target.parent !== place.id)) continue;
        prev.set(exit.to, id);
        queue.push(exit.to);
      }
    }
    if (!prev.has(place.id)) return undefined;
    const route: string[] = [];
    for (let id = place.id; id !== here.id; id = prev.get(id)!) route.unshift(id);
    route.push(placeId);
    return route;
  }

  /** Minutes the route to a place costs, or undefined when there is none. */
  routeCost(placeId: string): number | undefined {
    const ctx = this.ctx();
    const route = this.routeToPlace(placeId);
    if (!ctx || !route) return undefined;
    let from = this.location()?.id;
    let total = 0;
    for (const step of route) {
      const exit = from !== undefined ? ctx.locations.get(from)?.exits.find((e) => e.to === step) : undefined;
      total += exit?.costMinutes ?? 0;
      from = step;
    }
    return total;
  }

  /** Travels to a place on the map, leaving the current building first when needed. */
  travelToPlace(placeId: string): boolean {
    const route = this.routeToPlace(placeId);
    if (!route) return false;
    for (const step of route) {
      if (!this.travel(step)) return false;
      if (this.pending() !== undefined || this.ending() !== undefined) return true;
    }
    return true;
  }

  interact(clueId: string, actorId?: string): boolean {
    return this.run((ctx, state) => interact(ctx, state, clueId, actorId));
  }

  choose(source: { clue?: string; event?: string }, optionId: string, actorId?: string): boolean {
    return this.run((ctx, state) => choose(ctx, state, source, optionId, actorId));
  }

  dialogueChoose(index: number, actorId?: string): boolean {
    return this.run((ctx, state) => dialogueChoose(ctx, state, index, actorId));
  }

  endDialogue(): boolean {
    return this.run((ctx, state) => endDialogue(ctx, state));
  }

  combatAttack(targetId: string, weaponItemId?: string, flat = false): boolean {
    return this.run((ctx, state) => combatAttack(ctx, state, targetId, weaponItemId, flat));
  }

  combatGuard(): boolean {
    return this.run((ctx, state) => combatGuard(ctx, state));
  }

  /** Back to the room from the screen after a fight. */
  dismissAftermath(): void {
    this.aftermath.set(undefined);
  }

  /** Plays the turn of the enemy the fight waits on. */
  combatEnemyTurn(): boolean {
    return this.run((ctx, state) => combatEnemyTurn(ctx, state));
  }

  combatReload(weaponItemId?: string): boolean {
    return this.run((ctx, state) => combatReload(ctx, state, weaponItemId));
  }

  combatUseItem(itemId: string, targetId?: string): boolean {
    return this.run((ctx, state) => combatUseItem(ctx, state, itemId, targetId));
  }

  combatAbility(abilityId: string, targetId?: string): boolean {
    return this.run((ctx, state) => combatAbility(ctx, state, abilityId, targetId));
  }

  combatFlee(): boolean {
    return this.run((ctx, state) => combatFlee(ctx, state));
  }

  useAbility(actorId: string, abilityId: string, targetId?: string): boolean {
    return this.run((ctx, state) => useAbility(ctx, state, actorId, abilityId, targetId));
  }

  useItem(ownerId: string, itemId: string, targetId?: string): boolean {
    return this.run((ctx, state) => useItem(ctx, state, ownerId, itemId, targetId));
  }

  dropItem(ownerId: string, itemId: string): boolean {
    return this.run((ctx, state) => dropItem(ctx, state, ownerId, itemId));
  }

  giveItem(fromId: string, toId: string, itemId: string): boolean {
    return this.run((ctx, state) => giveItem(ctx, state, fromId, toId, itemId));
  }

  equip(ownerId: string, itemId: string, equipped: boolean): boolean {
    return this.run((ctx, state) => equip(ctx, state, ownerId, itemId, equipped));
  }

  /** What a basket of the open trade comes to, and what stands in its way. */
  tradeQuote(basket: TradeBasket) {
    return this.derive((ctx, state) => tradeQuote(ctx, state, basket));
  }

  strikeDeal(basket: TradeBasket, toId?: string): boolean {
    return this.run((ctx, state) => trade(ctx, state, basket, toId));
  }

  leaveTrade(): boolean {
    return this.run((ctx, state) => leaveTrade(ctx, state));
  }

  options(source: { clue?: string; event?: string }, actorId?: string) {
    return this.derive((ctx, state) => optionsView(ctx, state, source, actorId));
  }

  cluePreview(clueId: string, actorId?: string) {
    return this.derive((ctx, state) => cluePreview(ctx, state, clueId, actorId));
  }

  /** An amount with the universe's currency sign. */
  moneyText(amount: number | string): string {
    const currency = this.universe()?.settings.money.currency;
    return currency ? `${currency} ${amount}` : String(amount);
  }

  /** The time of day at a minute of the scenario's clock, as the log writes it. */
  clockAt(minute: number): string {
    const s = this.scenario();
    if (!s) return '';
    const total = s.startsAt.hour * 60 + s.startsAt.minute + minute;
    return `${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  /** The day of the scenario a minute of its clock falls on, from 1. */
  dayAt(minute: number): number {
    const s = this.scenario();
    return s ? Math.floor((s.startsAt.hour * 60 + s.startsAt.minute + minute) / 1440) + 1 : 1;
  }

  locationName(id: string) {
    return this.ctx()?.locations.get(id)?.name ?? id;
  }

  /** The skill at work (design bible 03 `ability_scene`), when the universe has a picture of it. */
  skillScene(id: string): string | undefined {
    return assetUrl(this.content.universeDir(), this.ctx()?.skills.get(id)?.scene);
  }

  skillName(id: string) {
    return this.ctx()?.skills.get(id)?.name ?? id;
  }

  /** A clue's name for the log; the id when the scenario no longer has it. */
  clueLabel(id: string) {
    const ctx = this.ctx();
    const state = this.state();
    return (ctx && state ? findClue(ctx, state, id)?.clue.label : undefined) ?? id;
  }

  characterName(id: string) {
    return this.state()?.party.find((c) => c.id === id)?.name ?? id;
  }

  merchantName(id: string) {
    return this.ctx()?.merchants.get(id)?.npc.name ?? id;
  }

  itemName(id: string) {
    return this.ctx()?.items.get(id)?.name ?? id;
  }

  /** Enemy kinds the log has met more than one of at once (`cultist-2`), so their names carry a number. */
  private readonly crowds = computed(() => {
    const kinds = new Set<string>();
    const see = (id: string | undefined) => {
      const m = id === undefined ? null : /^(.+)-(\d+)$/.exec(id);
      if (m && Number(m[2]) > 1) kinds.add(m[1]!);
    };
    for (const e of this.log()) {
      if (e.kind === 'attack') (see(e.attacker), see(e.target));
      else if (e.kind === 'combat') see(e.who);
    }
    for (const e of this.state()?.combat?.enemies ?? []) see(e.id);
    return kinds;
  });

  /**
   * Name of a party member or of an enemy instance (`cultist-2`), in the running fight and in the
   * log after it: the kind's name, with its number where several of the kind stood together.
   */
  participantName(id: string): LocalizedText {
    const member = this.state()?.party.find((c) => c.id === id);
    if (member) return member.name;
    const m = /^(.+)-(\d+)$/.exec(id);
    const kind = this.state()?.combat?.enemies.find((e) => e.id === id)?.enemy ?? m?.[1];
    const name = kind !== undefined ? this.ctx()?.enemies.get(kind)?.name : undefined;
    if (name === undefined || kind === undefined) return id;
    if (!m || !this.crowds().has(kind)) return name;
    const n = m[2]!;
    return typeof name === 'string' ? `${name} ${n}` : Object.fromEntries(Object.entries(name).map(([lang, text]) => [lang, `${text} ${n}`]));
  }

  /**
   * Runs an engine action the service has no command of its own for (the developer console's).
   * Returns what went wrong, or nothing.
   */
  command(fn: (ctx: EngineContext, state: GameState) => ActionResult): string | undefined {
    return this.run(fn) ? undefined : (this.error() ?? 'no game is running');
  }

  private derive<T>(fn: (ctx: EngineContext, state: GameState) => T): T | undefined {
    const ctx = this.ctx();
    const state = this.state();
    if (!ctx || !state) return undefined;
    try {
      return fn(ctx, state);
    } catch {
      return undefined;
    }
  }

  private run(fn: (ctx: EngineContext, state: GameState) => ActionResult): boolean {
    const ctx = this.ctx();
    const state = this.state();
    if (!ctx || !state) return false;
    try {
      const result = fn(ctx, state);
      this.state.set(result.state);
      this.lastEvents.set(result.events);
      const fought = result.events.find((e) => e.kind === 'aftermath');
      if (fought?.kind === 'aftermath' && result.state.ending === undefined) this.aftermath.set(fought);
      else if (result.state.ending !== undefined) this.aftermath.set(undefined);
      this.present(result);
      this.error.set(undefined);
      void this.autosave();
      return true;
    } catch (err) {
      this.error.set(err instanceof EngineError ? err.message : err instanceof Error ? err.message : String(err));
      return false;
    }
  }
}
