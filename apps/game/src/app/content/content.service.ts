import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LanguageService } from './language.service';
import {
  ContentManifest,
  assembleScenario,
  assembleUniverse,
  parseYamlText,
  type Issue,
  type Scenario,
  type Sources,
  type Universe,
} from '@rpg-engine/content-schema';

/**
 * Fetches content shipped as static files under `content/` and assembles it
 * with the same code the CLI validator uses. Content is treated as data: it is
 * validated before anything reads it.
 */
@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly http = inject(HttpClient);
  private readonly language = inject(LanguageService);
  private readonly base = 'content/';

  readonly manifest = signal<ContentManifest | undefined>(undefined);
  readonly universe = signal<Universe | undefined>(undefined);
  readonly scenario = signal<Scenario | undefined>(undefined);
  /** Folder of the loaded scenario under `content/`; audio and images in the content are relative to it. */
  readonly scenarioDir = signal<string | undefined>(undefined);
  readonly issues = signal<Issue[]>([]);
  readonly loading = signal(false);
  readonly ready = computed(() => this.universe() !== undefined && this.scenario() !== undefined);

  /** Loads the first campaign's first scenario and its universe. Enough for the skeleton. */
  async loadDefault(): Promise<void> {
    if (this.ready() || this.loading()) return;
    this.loading.set(true);
    try {
      const manifest = ContentManifest.parse(await firstValueFrom(this.http.get(`${this.base}manifest.json`)));
      this.manifest.set(manifest);
      const campaign = manifest.campaigns[0];
      const scenarioEntry = campaign?.scenarios[0];
      if (!campaign || !scenarioEntry) {
        this.issues.set([{ level: 'error', file: 'manifest.json', path: 'campaigns', message: 'no campaign with a scenario found' }]);
        return;
      }
      const scenarioSources = await this.fetchSources(scenarioEntry.dir, scenarioEntry.files);
      const header = scenarioSources['scenario.yaml'] !== undefined ? parseYamlText(scenarioSources['scenario.yaml'], 'scenario.yaml', []) : undefined;
      const universeId = (header as { universe?: string } | undefined)?.universe;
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
