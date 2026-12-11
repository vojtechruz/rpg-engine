import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { GameSessionService } from '../session/game-session.service';
import { DevService } from './dev.service';

interface Chip {
  label: string;
  command: string;
  on?: boolean;
  title?: string;
}

/**
 * The developer console's window: a command line with history and completion on the left, the
 * state as clickable chips on the right. A tool, not part of the game: it keeps its own plain
 * look whatever the universe's skin, and its texts are English only.
 */
@Component({
  selector: 'app-dev-console',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(keydown)': 'onPanelKey($event)' },
  template: `
    <section class="dev" aria-label="Developer console">
      <header class="dev-head">
        <strong>DEV</strong>
        <span class="dev-where">{{ where() }}</span>
        <span class="dev-quick">
          @for (q of quick(); track q.command) {
            <button type="button" (click)="run(q.command)" [title]="q.title ?? q.command">{{ q.label }}</button>
          }
          <button type="button" (click)="dev.open.set(false)" title="Close (Esc)">✕</button>
        </span>
      </header>
      <div class="dev-body">
        <div class="dev-main">
          <div class="dev-out" #out>
            @for (line of dev.lines(); track $index) {
              <div [class]="'dev-line ' + line.kind">{{ line.kind === 'in' ? '› ' : '' }}{{ line.text }}</div>
            } @empty {
              <div class="dev-line out">help lists the commands. Tab completes, ↑ recalls, Esc closes.</div>
            }
          </div>
          @if (candidates().length > 1) {
            <div class="dev-cands">
              @for (c of candidates(); track c) {
                <button type="button" (click)="pick(c)">{{ c }}</button>
              }
            </div>
          }
          <form class="dev-in" (submit)="submit($event)">
            <span>›</span>
            <input #input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command" [value]="text()" (input)="typed(input.value)" (keydown)="onInputKey($event)" />
          </form>
        </div>
        <aside class="dev-side">
          @for (group of groups(); track group.name) {
            <div class="dev-group">
              <span class="dev-name">{{ group.name }}</span>
              @for (chip of group.chips; track chip.label) {
                <button type="button" class="chip" [class.on]="chip.on" (click)="run(chip.command)" [title]="chip.title ?? chip.command">{{ chip.label }}</button>
              } @empty {
                <span class="dev-none">–</span>
              }
            </div>
          }
          @for (line of partyLines(); track $index) {
            <div class="dev-party">{{ line }}</div>
          }
        </aside>
      </div>
    </section>
  `,
  styles: `
    :host { position: fixed; inset: auto 0 0 0; z-index: 9000; }
    .dev { height: 45vh; min-height: 260px; display: flex; flex-direction: column; background: #14161afa; color: #d8dee9; border-top: 2px solid #8fbcbb; font: 13px/1.45 ui-monospace, Consolas, 'Cascadia Mono', monospace; }
    .dev-head { display: flex; align-items: center; gap: 12px; padding: 4px 10px; background: #0d0f12; }
    .dev-head strong { color: #8fbcbb; letter-spacing: 0.1em; }
    .dev-where { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #9aa5b5; }
    .dev-quick { display: flex; gap: 4px; flex-shrink: 0; }
    button { font: inherit; color: inherit; background: #252a33; border: 1px solid #3b4352; border-radius: 3px; padding: 1px 7px; cursor: pointer; }
    button:hover, button:focus-visible { border-color: #8fbcbb; outline: none; }
    .dev-body { flex: 1; min-height: 0; display: flex; }
    .dev-main { flex: 3; min-width: 0; display: flex; flex-direction: column; }
    .dev-out { flex: 1; overflow-y: auto; padding: 6px 10px; }
    .dev-line { white-space: pre-wrap; overflow-wrap: anywhere; }
    .dev-line.in { color: #8fbcbb; }
    .dev-line.err { color: #ff8a80; }
    .dev-cands { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px 10px; max-height: 5.5em; overflow-y: auto; border-top: 1px solid #252a33; }
    .dev-in { display: flex; align-items: center; gap: 6px; padding: 5px 10px; border-top: 1px solid #3b4352; color: #8fbcbb; }
    .dev-in input { flex: 1; font: inherit; color: #eceff4; background: transparent; border: 0; outline: none; }
    .dev-side { flex: 2; min-width: 0; overflow-y: auto; padding: 6px 10px; border-left: 1px solid #3b4352; }
    .dev-group { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px; margin-bottom: 6px; }
    .dev-name { color: #9aa5b5; min-width: 4.5em; }
    .dev-none { color: #5c6675; }
    .chip.on { background: #2f4a49; border-color: #8fbcbb; color: #eceff4; }
    .dev-party { color: #9aa5b5; white-space: pre-wrap; }
  `,
})
export class DevConsole {
  protected readonly dev = inject(DevService);
  private readonly session = inject(GameSessionService);
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');
  private readonly out = viewChild.required<ElementRef<HTMLElement>>('out');

  protected readonly text = signal('');
  protected readonly candidates = signal<string[]>([]);
  /** Where ↑/↓ stand in the history; the history's length means the line being typed. */
  private cursor = 0;

  protected readonly where = computed(() => {
    const ctx = this.session.ctx();
    const s = this.session.state();
    if (!ctx || !s) return 'no game is running · start';
    const rolls = s.dev?.rolls?.length ? ` · next rolls ${s.dev.rolls.join(' ')}` : '';
    const pending = s.pending ? ` · pending ${s.pending.type}` : '';
    return `${s.scenarioId} · ${ctx.scenario.acts[s.actIndex]?.id} · ${s.locationId} · ${this.session.clockText()} (${s.minutes} min) · seed ${s.seed}${pending}${s.ending !== undefined ? ` · ended ${s.ending}` : ''}${rolls}`;
  });

  protected readonly quick = computed<Chip[]>(() => {
    const s = this.session.state();
    if (!s) return [{ label: 'start', command: 'start', title: 'New game with the default party' }];
    return [
      { label: 'heal', command: 'heal' },
      { label: '+1 h', command: 'time 60' },
      { label: 'roll 1', command: 'roll 1', title: 'The next roll is a 1 (the best)' },
      { label: 'roll 100', command: 'roll 100', title: 'The next roll is a 100 (the worst)' },
      ...(s.combat ? [{ label: 'win', command: 'win' }] : []),
      ...(s.pending ? [{ label: 'free', command: 'free', title: `Drop the pending ${s.pending.type}` }] : []),
      { label: 'restart', command: 'start', title: 'New game, same campaign, default party' },
    ];
  });

  protected readonly groups = computed<{ name: string; chips: Chip[] }[]>(() => {
    const ctx = this.session.ctx();
    const s = this.session.state();
    if (!ctx || !s) return [];
    const act = ctx.scenario.acts[s.actIndex]?.id;
    return [
      { name: 'acts', chips: ctx.scenario.acts.map((a) => ({ label: a.id, command: `act ${a.id}`, on: a.id === act })) },
      { name: 'places', chips: [...ctx.locations.keys()].map((id) => ({ label: id, command: `goto ${id}`, on: id === s.locationId })) },
      { name: 'flags', chips: Object.entries(s.flags).map(([id, on]) => ({ label: id, command: `flag ${id} ${on ? 'off' : 'on'}`, on })) },
      {
        name: 'clues',
        chips: [...ctx.clues.keys()].map((id) => ({ label: s.clues[id] ? `${id}: ${s.clues[id]}` : id, command: s.clues[id] === undefined ? `clue ${id}` : `clue ${id} resolved`, on: s.clues[id] === 'resolved' })),
      },
      { name: 'fights', chips: [...ctx.combats.keys()].map((id) => ({ label: id, command: `fight ${id}`, on: s.combat?.combat === id })) },
      { name: 'talks', chips: [...ctx.dialogues.keys()].map((id) => ({ label: id, command: `talk ${id}`, on: s.pending?.type === 'dialogue' && s.pending.dialogue === id })) },
      { name: 'endings', chips: ctx.scenario.endings.map((e) => ({ label: e.id, command: `end ${e.id}`, on: s.ending === e.id })) },
    ];
  });

  protected readonly partyLines = computed(() => {
    const s = this.session.state();
    if (!s) return [];
    const counters = Object.entries({ ...s.counters, ...s.goals }).map(([k, v]) => `${k}=${v}`);
    return [
      ...s.party.map(
        (c, i) =>
          `@${i + 1} ${c.archetype ?? c.id}${c.down ? ' DOWN' : ''}  ${Object.entries(c.resources)
            .map(([k, r]) => `${k} ${r.current}/${r.max}`)
            .join('  ')}${c.money !== undefined ? `  money ${c.money}` : ''}${c.conditions.length > 0 ? `  [${c.conditions.join(' ')}]` : ''}`,
      ),
      ...(counters.length > 0 ? [`counters  ${counters.join('  ')}`] : []),
    ];
  });

  constructor() {
    effect(() => {
      this.dev.lines();
      const out = this.out().nativeElement;
      queueMicrotask(() => (out.scrollTop = out.scrollHeight));
    });
    effect(() => this.input().nativeElement.focus());
  }

  protected typed(value: string): void {
    this.text.set(value);
    this.candidates.set([]);
    this.cursor = this.dev.history().length;
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    await this.run(this.text());
  }

  protected async run(line: string): Promise<void> {
    await this.dev.submit(line);
    this.set('');
    this.cursor = this.dev.history().length;
    this.input().nativeElement.focus();
  }

  protected pick(candidate: string): void {
    this.set(candidate);
    this.input().nativeElement.focus();
  }

  protected onInputKey(event: KeyboardEvent): void {
    const history = this.dev.history();
    switch (event.key) {
      case 'Tab': {
        event.preventDefault();
        const found = this.dev.complete(this.text());
        if (found.length === 1) this.set(found[0]!);
        else if (found.length > 1) {
          // Fill in what all candidates share, then show them.
          let shared = found[0]!;
          for (const f of found) while (!f.startsWith(shared)) shared = shared.slice(0, -1);
          if (shared.length > this.text().length) this.text.set(shared);
          this.candidates.set(found.slice(0, 40));
        }
        break;
      }
      case 'ArrowUp':
        event.preventDefault();
        if (this.cursor > 0) this.text.set(history[--this.cursor] ?? '');
        break;
      case 'ArrowDown':
        event.preventDefault();
        if (this.cursor < history.length) this.text.set(history[++this.cursor] ?? '');
        break;
    }
  }

  /** Keys stay in the console: the game's shortcuts must not fire while it has the focus. */
  protected onPanelKey(event: KeyboardEvent): void {
    event.stopPropagation();
    if (event.key === 'Escape' || event.code === 'Backquote') {
      event.preventDefault();
      this.dev.open.set(false);
    }
  }

  private set(text: string): void {
    this.text.set(text);
    this.candidates.set([]);
  }
}
