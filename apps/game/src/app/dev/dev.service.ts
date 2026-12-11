import { Injectable, computed, inject, isDevMode, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DEV_COMMANDS, completeDevCommand, devIds, parseDevCommand, runDevCommand, type DevIdKind, type LogEntry } from '@rpg-engine/core';
import { ContentService, storedUniverse } from '../content/content.service';
import { GameSessionService } from '../session/game-session.service';
import { partyRules } from '../session/party-rules';
import { typing } from '../shell/digit-keys';
import { DEV_SEED, defaultParty, type DevStartOptions } from './dev-start-options';

const DEV_KEY = 'rpg-engine.dev';

export interface DevLine {
  kind: 'in' | 'out' | 'err';
  text: string;
}

export interface DevResult {
  ok: boolean;
  lines: string[];
}

/** Commands the app answers itself; everything else goes to the engine (`@rpg-engine/core` dev.ts). */
const APP_COMMANDS = [
  { usage: 'help', about: 'this list' },
  { usage: 'start [universe] [campaign]', about: 'new game with the default party, no creation screen' },
  { usage: 'state', about: 'the state in short' },
  { usage: 'ids <kind>', about: 'ids of a kind: location, item, clue, act, …' },
  { usage: 'clear', about: 'empty this window' },
];

function readSwitch(): boolean {
  try {
    const asked = new URLSearchParams(location.search).get('dev');
    if (asked === '1') localStorage.setItem(DEV_KEY, '1');
    if (asked === '0') localStorage.removeItem(DEV_KEY);
    return localStorage.getItem(DEV_KEY) === '1';
  } catch {
    return false;
  }
}

/** One log entry as a console line: the kind and what changed, without the prose. */
function eventLine(e: LogEntry): string {
  const { t: _t, kind, ...rest } = e as LogEntry & Record<string, unknown>;
  const facts = Object.entries(rest)
    .filter(([key]) => key !== 'text' && key !== 'audio' && key !== 'breakdown' && key !== 'weapon')
    .map(([key, value]) => `${key}=${key === 'check' ? `${(value as { skill: string }).skill} roll ${(value as { roll: number }).roll}/${(value as { target: number }).target} ${(value as { degree: string }).degree}` : typeof value === 'object' ? JSON.stringify(value) : String(value)}`);
  return `  ${kind}${facts.length > 0 ? ` ${facts.join(' ')}` : ''}`;
}

/**
 * The developer console (docs/engine.md, "Developer console"): on in a development build, or in
 * any build after `?dev=1` (off again with `?dev=0`). The key left of 1 opens it; `window.gameDev`
 * gives the same commands to scripts and browser tests.
 */
@Injectable({ providedIn: 'root' })
export class DevService {
  private readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);
  private readonly router = inject(Router);

  readonly enabled = signal(readSwitch() || isDevMode());
  readonly open = signal(false);
  readonly lines = signal<DevLine[]>([]);
  readonly history = signal<string[]>([]);
  /** The running game was changed by the console. */
  readonly touched = computed(() => this.session.state()?.dev !== undefined);

  constructor() {
    if (!this.enabled() || typeof document === 'undefined') return;
    document.addEventListener('keydown', (event) => {
      if ((event.code !== 'Backquote' && event.key !== '`') || event.ctrlKey || event.altKey || event.metaKey || typing(event.target)) return;
      event.preventDefault();
      this.open.update((o) => !o);
    });
    const handle = {
      run: (line: string) => this.exec(line),
      start: (options: DevStartOptions = {}) => this.start(options),
      state: () => this.session.state(),
      ids: () => this.ids(),
      help: () => this.help(),
    };
    // `gameDev` is the name shared by the sister games (framework U29); `rpgDev` came first here.
    const global = globalThis as Record<string, unknown>;
    global['gameDev'] = handle;
    global['rpgDev'] = handle;
  }

  /** Ids of the loaded content by kind, or nothing before a game runs. */
  ids(): Record<DevIdKind, string[]> | undefined {
    const ctx = this.session.ctx();
    return ctx ? devIds(ctx) : undefined;
  }

  complete(line: string): string[] {
    const ctx = this.session.ctx();
    const first = line.trim().split(/\s+/)[0] ?? '';
    const app = line.includes(' ') ? [] : APP_COMMANDS.map((c) => c.usage.split(' ')[0]!).filter((n) => n.startsWith(first) && first !== '').map((n) => `${n} `);
    return [...(ctx ? completeDevCommand(ctx, line) : []), ...app];
  }

  /** Runs a line and writes it and its outcome into the window. */
  async submit(line: string): Promise<DevResult> {
    const text = line.trim();
    if (text === '') return { ok: true, lines: [] };
    this.history.update((h) => [...h.filter((l) => l !== text), text].slice(-50));
    this.lines.update((l) => [...l, { kind: 'in', text }]);
    const result = await this.exec(text);
    if (text === 'clear') this.lines.set([]);
    else this.lines.update((l) => [...l, ...result.lines.map((t): DevLine => ({ kind: result.ok ? 'out' : 'err', text: t }))].slice(-300));
    return result;
  }

  /** Runs a line without writing to the window: what `window.rpgDev.run` and the quick start call. */
  async exec(line: string): Promise<DevResult> {
    const [name, ...args] = line.trim().split(/\s+/);
    switch (name) {
      case 'help':
        return { ok: true, lines: this.help() };
      case 'clear':
        return { ok: true, lines: [] };
      case 'start': {
        const options: DevStartOptions = {};
        if (args[0] !== undefined) options.universe = args[0];
        if (args[1] !== undefined) options.campaign = args[1];
        const error = await this.start(options);
        return error === undefined ? { ok: true, lines: [`started ${this.session.scenario()?.id} with ${this.session.party().map((c) => c.archetype).join(', ')}`] } : { ok: false, lines: [error] };
      }
      case 'state':
        return this.describe();
      case 'ids': {
        const ids = this.ids();
        if (!ids) return { ok: false, lines: ['no game is running; try start'] };
        const kind = args[0] as DevIdKind | undefined;
        if (kind === undefined || !(kind in ids)) return { ok: kind === undefined, lines: [`kinds: ${Object.keys(ids).join(', ')}`] };
        return { ok: true, lines: [ids[kind].join(', ') || 'none'] };
      }
    }
    const ctx = this.session.ctx();
    const state = this.session.state();
    if (!ctx || !state) return { ok: false, lines: ['no game is running; try start'] };
    const parsed = parseDevCommand(ctx, state, line);
    if (!parsed.ok) return { ok: false, lines: [parsed.error] };
    const error = this.session.command((c, s) => runDevCommand(c, s, parsed.request));
    if (error !== undefined) return { ok: false, lines: [error] };
    const events = this.session.lastEvents().map(eventLine);
    return { ok: true, lines: events.length > 0 ? events : ['  ok'] };
  }

  /**
   * A new game without the menu and the creation screen: loads the content, takes the default
   * party (or the named one) as written, starts with a fixed seed, runs the lines and shows the
   * game. Resolves to what went wrong, or nothing.
   */
  async start(options: DevStartOptions = {}): Promise<string | undefined> {
    const universes = await this.content.listUniverses();
    const universeId = options.universe ?? this.session.universe()?.id ?? storedUniverse() ?? universes[0]?.id;
    if (universeId === undefined || !universes.some((u) => u.id === universeId)) return `no universe ${universeId ?? ''}; known: ${universes.map((u) => u.id).join(', ')}`;
    const campaigns = this.content.campaignsOf(universeId);
    const current = this.content.campaignId();
    const choice = campaigns.find((c) => c.id === (options.campaign ?? current)) ?? (options.campaign === undefined ? campaigns[0] : undefined);
    if (!choice) return `no campaign ${options.campaign ?? ''} in ${universeId}; known: ${campaigns.map((c) => c.id).join(', ')}`;
    const scenarioId = options.scenario ?? choice.campaign?.start;
    if (scenarioId !== undefined && !choice.scenarioIds.includes(scenarioId)) return `no scenario ${scenarioId} in ${choice.id}; known: ${choice.scenarioIds.join(', ')}`;
    await this.content.loadCampaign(choice.id, scenarioId);
    const universe = this.content.universe();
    const scenario = this.content.scenario();
    if (!universe || !scenario || universe.id !== universeId) return `could not load ${universeId}/${choice.id}`;
    const rules = partyRules(universe, this.content.campaign(), scenario);
    const party = options.party ?? defaultParty(rules, universe.archetypes.map((a) => a.id));
    if (!this.session.start(party.map((archetype, i) => ({ archetype, main: i === 0 })), options.seed ?? DEV_SEED, true)) return this.session.error() ?? 'the game did not start';
    for (const line of options.run ?? []) {
      const result = await this.exec(line);
      if (!result.ok) return `${line}: ${result.lines.join(' ')}`;
    }
    await this.router.navigateByUrl('/play');
    return undefined;
  }

  help(): string[] {
    const width = Math.max(...DEV_COMMANDS.map((c) => c.usage.length), ...APP_COMMANDS.map((c) => c.usage.length));
    return [
      ...[...APP_COMMANDS, ...DEV_COMMANDS].map((c) => `${c.usage.padEnd(width + 2)}${c.about}`),
      '',
      '@2 in front names the acting party member: @2 give rope. Tab completes, ↑ recalls.',
    ];
  }

  private describe(): DevResult {
    const ctx = this.session.ctx();
    const s = this.session.state();
    if (!ctx || !s) return { ok: false, lines: ['no game is running; try start'] };
    const pairs = (o: Record<string, unknown>) =>
      Object.entries(o)
        .map(([k, v]) => `${k}=${String(v)}`)
        .join(' ') || '–';
    return {
      ok: true,
      lines: [
        `${s.universeId}/${s.scenarioId} · act ${ctx.scenario.acts[s.actIndex]?.id} · at ${s.locationId} · minute ${s.minutes} · seed ${s.seed}`,
        `pending: ${s.pending ? JSON.stringify(s.pending) : '–'} · ending: ${s.ending ?? '–'} · queued rolls: ${s.dev?.rolls?.join(' ') || '–'}`,
        `flags: ${pairs(s.flags)}`,
        `counters: ${pairs(s.counters)} · goals: ${pairs(s.goals)}`,
        `clues: ${pairs(s.clues)}`,
        ...s.party.map((c, i) => `@${i + 1} ${c.id} ${c.archetype ?? ''}${c.down ? ' DOWN' : ''} · ${Object.entries(c.resources).map(([k, r]) => `${k} ${r.current}/${r.max}`).join(' ')}${c.money !== undefined ? ` · money ${c.money}` : ''}${c.conditions.length > 0 ? ` · ${c.conditions.join(' ')}` : ''}`),
      ],
    };
  }
}
