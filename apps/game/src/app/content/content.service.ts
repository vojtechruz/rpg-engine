import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LanguageService } from './language.service';
import {
  Campaign,
  ContentManifest,
  assembleScenario,
  assembleUniverse,
  parseYamlText,
  type Issue,
  type LocalizedText,
  type Scenario,
  type Sources,
  type Universe,
} from '@rpg-engine/content-schema';

/** A campaign the menu offers, with what it shows before anything else is loaded. */
export interface CampaignChoice {
  id: string;
  name: LocalizedText;
  summary: LocalizedText;
  universeId: string;
  scenarioIds: string[];
}

const CAMPAIGN_KEY = 'rpg-engine.campaign';

/**
 * Fetches content shipped as static files under `content/` and assembles it
 * with the same code the CLI validator uses. Content is treated as data: it is
 * validated before anything reads it. One campaign is loaded at a time: its
 * first scenario and that scenario's universe.
 */
@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly http = inject(HttpClient);
  private readonly language = inject(LanguageService);
  private readonly base = 'content/';

  readonly manifest = signal<ContentManifest | undefined>(undefined);
  /** Every campaign in the content, in manifest order. */
  readonly campaigns = signal<CampaignChoice[]>([]);
  /** The loaded (or loading) campaign. */
  readonly campaignId = signal<string | undefined>(undefined);
  readonly universe = signal<Universe | undefined>(undefined);
  readonly scenario = signal<Scenario | undefined>(undefined);
  /** Folder of the loaded scenario under `content/`; audio and images in the content are relative to it. */
  readonly scenarioDir = signal<string | undefined>(undefined);
  readonly issues = signal<Issue[]>([]);
  readonly loading = signal(false);
  readonly ready = computed(() => this.universe() !== undefined && this.scenario() !== undefined);

  private manifestRequest: Promise<ContentManifest | undefined> | undefined;
  private current: Promise<void> | undefined;

  /** Loads the campaign picked last time (remembered in this browser), or the first one. */
  loadDefault(): Promise<void> {
    return this.loadCampaign(this.campaignId() ?? storedCampaign());
  }

  /** Loads a campaign's first scenario and its universe. Nothing happens when it is already loaded. */
  async loadCampaign(id: string | undefined): Promise<void> {
    if (this.current) await this.current;
    const manifest = await this.ensureManifest();
    if (!manifest) return;
    const entry = manifest.campaigns.find((c) => c.id === id) ?? manifest.campaigns[0];
    if (!entry) {
      this.issues.set([{ level: 'error', file: 'manifest.json', path: 'campaigns', message: 'no campaign with a scenario found' }]);
      return;
    }
    if (this.campaignId() === entry.id && this.ready()) return;
    this.current = this.load(manifest, entry);
    try {
      await this.current;
    } finally {
      this.current = undefined;
    }
  }

  /** Loads the campaign a save belongs to, found by its scenario and universe; keeps the current one when none matches. */
  async loadForSave(universeId: string, scenarioId: string): Promise<void> {
    await this.ensureManifest();
    const match = this.campaigns().find((c) => c.universeId === universeId && c.scenarioIds.includes(scenarioId));
    await this.loadCampaign(match?.id ?? this.campaignId() ?? storedCampaign());
  }

  private ensureManifest(): Promise<ContentManifest | undefined> {
    this.manifestRequest ??= (async () => {
      try {
        const manifest = ContentManifest.parse(await firstValueFrom(this.http.get(`${this.base}manifest.json`)));
        this.manifest.set(manifest);
        this.campaigns.set(await Promise.all(manifest.campaigns.map((c) => this.describeCampaign(c))));
        return manifest;
      } catch (err) {
        this.issues.set([{ level: 'error', file: 'manifest.json', path: '', message: err instanceof Error ? err.message : String(err) }]);
        return undefined;
      }
    })();
    return this.manifestRequest;
  }

  /** Reads `campaign.yaml` for the menu; a broken file still lists the campaign by id. */
  private async describeCampaign(entry: ContentManifest['campaigns'][number]): Promise<CampaignChoice> {
    const fallback: CampaignChoice = { id: entry.id, name: entry.id, summary: '', universeId: '', scenarioIds: entry.scenarios.map((s) => s.id) };
    try {
      const text = await firstValueFrom(this.http.get(`${this.base}${entry.file}`, { responseType: 'text' }));
      const parsed = Campaign.safeParse(parseYamlText(text, entry.file, []));
      if (!parsed.success) return fallback;
      return { ...fallback, name: parsed.data.name, summary: parsed.data.summary, universeId: parsed.data.universe };
    } catch {
      return fallback;
    }
  }

  private async load(manifest: ContentManifest, campaign: ContentManifest['campaigns'][number]): Promise<void> {
    this.loading.set(true);
    this.campaignId.set(campaign.id);
    try {
      const scenarioEntry = campaign.scenarios[0];
      if (!scenarioEntry) {
        this.issues.set([{ level: 'error', file: `${campaign.dir}/campaign.yaml`, path: 'scenarios', message: 'the campaign has no scenario' }]);
        return;
      }
      const scenarioSources = await this.fetchSources(scenarioEntry.dir, scenarioEntry.files);
      const header = scenarioSources['scenario.yaml'] !== undefined ? parseYamlText(scenarioSources['scenario.yaml'], 'scenario.yaml', []) : undefined;
      const universeId = (header as { universe?: string } | undefined)?.universe ?? this.campaigns().find((c) => c.id === campaign.id)?.universeId;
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
      rememberCampaign(campaign.id);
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
