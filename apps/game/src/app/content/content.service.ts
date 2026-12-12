import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LanguageService } from './language.service';
import {
  Campaign,
  ContentManifest,
  GameManifest,
  assembleScenario,
  assembleUniverse,
  parseYamlText,
  type Issue,
  type LocalizedText,
  type Scenario,
  type Sources,
  type GameScenes,
  type Universe,
  UniverseManifest,
  type UniverseBarIcons,
  type UniverseScenes,
} from '@rpg-engine/content-schema';

/** A campaign the menu offers, with what it shows before anything else is loaded. */
export interface CampaignChoice {
  id: string;
  name: LocalizedText;
  summary: LocalizedText;
  universeId: string;
  /** Folder under `content/`, the base of its cover. */
  dir: string;
  scenarioIds: string[];
  /** The parsed campaign file, when it is valid. */
  campaign?: Campaign;
}

/** A universe the world picker offers, read from its `universe.yaml` before anything else is loaded. */
export interface UniverseChoice {
  id: string;
  /** Folder under `content/`, the base of its scene images. */
  dir: string;
  name: LocalizedText;
  description?: LocalizedText;
  scenes?: UniverseScenes;
  barIcons?: UniverseBarIcons;
}

const CAMPAIGN_KEY = 'rpg-engine.campaign';
const UNIVERSE_KEY = 'rpg-engine.universe';

/**
 * Fetches content shipped as static files under `content/` and assembles it
 * with the same code the CLI validator uses. Content is treated as data: it is
 * validated before anything reads it. One campaign is loaded at a time: one
 * of its scenarios (the start scenario unless asked otherwise) and the
 * campaign's universe.
 */
@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly http = inject(HttpClient);
  private readonly language = inject(LanguageService);
  private readonly base = 'content/';

  readonly manifest = signal<ContentManifest | undefined>(undefined);
  /** Every universe in the content, in manifest order. */
  readonly universes = signal<UniverseChoice[]>([]);
  /** The game-level scene pools of `content/game.yaml` (the world picker's paintings); undefined without one. */
  readonly gameScenes = signal<GameScenes | undefined>(undefined);
  /** Every campaign in the content, in manifest order. */
  readonly campaigns = signal<CampaignChoice[]>([]);
  /** The loaded (or loading) campaign. */
  readonly campaignId = signal<string | undefined>(undefined);
  /** The loaded campaign's graph, for moving between its scenarios. */
  readonly campaign = signal<Campaign | undefined>(undefined);
  readonly universe = signal<Universe | undefined>(undefined);
  readonly scenario = signal<Scenario | undefined>(undefined);
  /** Folder of the loaded scenario under `content/`; audio and images in the content are relative to it. */
  readonly scenarioDir = signal<string | undefined>(undefined);
  /** Folder of the loaded universe under `content/`; portraits, enemies, items and icons are relative to it. */
  readonly universeDir = signal<string | undefined>(undefined);
  readonly issues = signal<Issue[]>([]);
  readonly loading = signal(false);
  readonly ready = computed(() => this.universe() !== undefined && this.scenario() !== undefined);
  /** The loaded universe as the world picker knows it (folder, scenes). */
  readonly universeChoice = computed(() => {
    const id = this.universe()?.id;
    return id === undefined ? undefined : this.universes().find((u) => u.id === id);
  });

  private manifestRequest: Promise<ContentManifest | undefined> | undefined;
  private current: Promise<void> | undefined;

  /** Loads the campaign picked last time (remembered in this browser), or the first one. */
  loadDefault(): Promise<void> {
    return this.loadCampaign(this.campaignId() ?? storedCampaign());
  }

  /**
   * Loads a campaign and one of its scenarios with the universe. Without a
   * scenario id, whatever scenario of the campaign is loaded stays, else its
   * start scenario comes. Nothing happens when the wanted content is loaded.
   */
  async loadCampaign(id: string | undefined, scenarioId?: string): Promise<void> {
    if (this.current) await this.current;
    const manifest = await this.ensureManifest();
    if (!manifest) return;
    const entry = manifest.campaigns.find((c) => c.id === id) ?? manifest.campaigns[0];
    if (!entry) {
      this.issues.set([{ level: 'error', file: 'manifest.json', path: 'campaigns', message: 'no campaign with a scenario found' }]);
      return;
    }
    if (this.campaignId() === entry.id && this.ready() && (scenarioId === undefined || this.scenario()?.id === scenarioId)) return;
    const choice = this.campaigns().find((c) => c.id === entry.id);
    const wanted = scenarioId ?? choice?.campaign?.start;
    const scenarioEntry = entry.scenarios.find((s) => s.id === wanted) ?? entry.scenarios[0];
    if (!scenarioEntry) {
      this.issues.set([{ level: 'error', file: `${entry.dir}/campaign.yaml`, path: 'scenarios', message: 'the campaign has no scenario' }]);
      return;
    }
    this.current = this.load(manifest, entry, choice, scenarioEntry);
    try {
      await this.current;
    } finally {
      this.current = undefined;
    }
  }

  /** The universes of the content, once the manifest is read. */
  async listUniverses(): Promise<UniverseChoice[]> {
    await this.ensureManifest();
    return this.universes();
  }

  /** The campaigns of one universe, in manifest order. */
  campaignsOf(universeId: string): CampaignChoice[] {
    return this.campaigns().filter((c) => c.universeId === universeId);
  }

  /**
   * Loads a universe for its title screen through one of its campaigns: the campaign picked
   * last time when it belongs to the universe, else the universe's first. Resolves to false
   * when the content has no such universe or no campaign for it.
   */
  async loadUniverse(universeId: string): Promise<boolean> {
    await this.ensureManifest();
    const mine = this.campaignsOf(universeId);
    const first = mine[0];
    if (!first) return false;
    const remembered = this.campaignId() ?? storedCampaign();
    const id = mine.some((c) => c.id === remembered) ? remembered : first.id;
    await this.loadCampaign(id);
    return this.universe()?.id === universeId;
  }

  /** Loads the start scenario of the current (or remembered) campaign, for a new game. */
  async loadStart(): Promise<void> {
    await this.ensureManifest();
    const id = this.campaignId() ?? storedCampaign() ?? this.campaigns()[0]?.id;
    const choice = this.campaigns().find((c) => c.id === id);
    await this.loadCampaign(id, choice?.campaign?.start);
  }

  /** Loads another scenario of the loaded campaign, for the next step of a running campaign. */
  loadScenario(scenarioId: string): Promise<void> {
    return this.loadCampaign(this.campaignId(), scenarioId);
  }

  /** Loads the campaign and scenario a save belongs to; keeps the current campaign when none has the scenario. */
  async loadForSave(universeId: string, scenarioId: string): Promise<void> {
    await this.ensureManifest();
    const match = this.campaigns().find((c) => c.universeId === universeId && c.scenarioIds.includes(scenarioId));
    if (match) await this.loadCampaign(match.id, scenarioId);
    else await this.loadCampaign(this.campaignId() ?? storedCampaign());
  }

  private ensureManifest(): Promise<ContentManifest | undefined> {
    this.manifestRequest ??= (async () => {
      try {
        const manifest = ContentManifest.parse(await firstValueFrom(this.http.get(`${this.base}manifest.json`)));
        this.manifest.set(manifest);
        const [universes, campaigns] = await Promise.all([
          Promise.all(manifest.universes.map((u) => this.describeUniverse(u))),
          Promise.all(manifest.campaigns.map((c) => this.describeCampaign(c))),
        ]);
        this.universes.set(universes);
        this.campaigns.set(campaigns);
        if (manifest.game) void this.describeGame(manifest.game);
        return manifest;
      } catch (err) {
        this.issues.set([{ level: 'error', file: 'manifest.json', path: '', message: err instanceof Error ? err.message : String(err) }]);
        return undefined;
      }
    })();
    return this.manifestRequest;
  }

  /** Reads `universe.yaml` for the world picker; a broken file still lists the universe by id. */
  private async describeUniverse(entry: ContentManifest['universes'][number]): Promise<UniverseChoice> {
    const fallback: UniverseChoice = { id: entry.id, dir: entry.dir, name: entry.id };
    try {
      const text = await firstValueFrom(this.http.get(`${this.base}${entry.dir}/universe.yaml`, { responseType: 'text' }));
      const parsed = UniverseManifest.safeParse(parseYamlText(text, 'universe.yaml', []));
      if (!parsed.success) return fallback;
      return { ...fallback, name: parsed.data.name, description: parsed.data.description, scenes: parsed.data.scenes, barIcons: parsed.data.barIcons };
    } catch {
      return fallback;
    }
  }

  /** Reads `game.yaml` for the screens outside any universe; a broken file just leaves them without paintings. */
  private async describeGame(file: string): Promise<void> {
    try {
      const text = await firstValueFrom(this.http.get(`${this.base}${file}`, { responseType: 'text' }));
      const parsed = GameManifest.safeParse(parseYamlText(text, file, []));
      if (parsed.success) this.gameScenes.set(parsed.data.scenes);
    } catch {
      // No paintings; the picker shows its background colour.
    }
  }

  /** Reads `campaign.yaml` for the menu; a broken file still lists the campaign by id. */
  private async describeCampaign(entry: ContentManifest['campaigns'][number]): Promise<CampaignChoice> {
    const fallback: CampaignChoice = { id: entry.id, name: entry.id, summary: '', universeId: '', dir: entry.dir, scenarioIds: entry.scenarios.map((s) => s.id) };
    try {
      const text = await firstValueFrom(this.http.get(`${this.base}${entry.file}`, { responseType: 'text' }));
      const parsed = Campaign.safeParse(parseYamlText(text, entry.file, []));
      if (!parsed.success) return fallback;
      return { ...fallback, name: parsed.data.name, summary: parsed.data.summary, universeId: parsed.data.universe, campaign: parsed.data };
    } catch {
      return fallback;
    }
  }

  private async load(
    manifest: ContentManifest,
    campaign: ContentManifest['campaigns'][number],
    choice: CampaignChoice | undefined,
    scenarioEntry: ContentManifest['campaigns'][number]['scenarios'][number],
  ): Promise<void> {
    this.loading.set(true);
    this.campaignId.set(campaign.id);
    this.campaign.set(choice?.campaign);
    try {
      const scenarioSources = await this.fetchSources(scenarioEntry.dir, scenarioEntry.files);
      const header = scenarioSources['scenario.yaml'] !== undefined ? parseYamlText(scenarioSources['scenario.yaml'], 'scenario.yaml', []) : undefined;
      const universeId = (header as { universe?: string } | undefined)?.universe ?? choice?.universeId;
      const universeEntry = manifest.universes.find((u) => u.id === universeId) ?? manifest.universes[0];
      if (!universeEntry) {
        this.issues.set([{ level: 'error', file: 'manifest.json', path: 'universes', message: 'no universe found' }]);
        return;
      }
      const universeResult = assembleUniverse(await this.fetchSources(universeEntry.dir, universeEntry.files));
      const scenarioResult = assembleScenario(scenarioSources, universeResult.data);
      if (universeResult.data) this.language.fallback.set(universeResult.data.defaultLanguage);
      this.issues.set([...universeResult.issues, ...scenarioResult.issues]);
      this.universe.set(universeResult.data);
      this.scenario.set(scenarioResult.data);
      this.scenarioDir.set(scenarioEntry.dir);
      this.universeDir.set(universeEntry.dir);
      rememberCampaign(campaign.id);
      if (universeResult.data) rememberUniverse(universeResult.data.id);
    } finally {
      this.loading.set(false);
    }
  }

  private async fetchSources(dir: string, files: string[]): Promise<Sources> {
    const entries = await Promise.all(
      files.map(async (f) => [f, await firstValueFrom(this.http.get(`${this.base}${dir}/${f}`, { responseType: 'text' }))] as const),
    );
    return Object.fromEntries(entries);
  }
}

/** The universe loaded last in this browser: the `/menu` redirect and the world picker read it. */
export function storedUniverse(): string | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : (localStorage.getItem(UNIVERSE_KEY) ?? undefined);
  } catch {
    return undefined;
  }
}

function rememberUniverse(id: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(UNIVERSE_KEY, id);
  } catch {
    // Private mode or a full store: the choice just is not remembered.
  }
}

function storedCampaign(): string | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : (localStorage.getItem(CAMPAIGN_KEY) ?? undefined);
  } catch {
    return undefined;
  }
}

function rememberCampaign(id: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CAMPAIGN_KEY, id);
  } catch {
    // Private mode or a full store: the choice just is not remembered.
  }
}
