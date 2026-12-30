import { Pipe, PipeTransform, inject } from '@angular/core';
import { resolveText, type LocalizedText } from '@rpg-engine/content-schema';
import type { LogEntry } from '@rpg-engine/core';
import { LanguageService } from '../content/language.service';
import { UiTextService } from '../i18n/ui-text.service';
import { GameSessionService } from './game-session.service';

/** Renders a structured log entry as one line of text in the current language. */
@Pipe({ name: 'logLine', pure: false })
export class LogLinePipe implements PipeTransform {
  private readonly session = inject(GameSessionService);
  private readonly language = inject(LanguageService);
  private readonly ui = inject(UiTextService);

  /** A goal by the words the player knows it by; its id when the scenario does not have it. */
  private goalName(id: string): string {
    const goal = this.session.scenario()?.acts.flatMap((a) => a.goals).find((g) => g.id === id);
    return goal ? resolveText(goal.label, this.language.current(), this.language.fallback()) : id;
  }

  /** `bare` leaves the degree out of a check line, for a place that shows it as a mark of its own. */
  transform(e: LogEntry, bare = false): string {
    const t = (x: LocalizedText | undefined) => (x === undefined ? '' : resolveText(x, this.language.current(), this.language.fallback()));
    const who = (id: string) => t(this.session.characterName(id));
    const u = this.ui.t.bind(this.ui);
    const vs = u('log.vs');
    switch (e.kind) {
      case 'text':
        return t(e.text);
      case 'narration':
        return `“${t(e.text)}”`;
      case 'move':
        return `→ ${t(this.session.locationName(e.location))}`;
      case 'check':
        return `${who(e.check.rollerId)}: ${t(this.session.skillName(e.check.skill))} ${e.check.roll} ${vs} ${e.check.target}${bare ? '' : ` → ${u(`degree.${e.check.degree}`)}`}${e.text !== undefined ? `. ${t(e.text)}` : ''}`;
      case 'item':
        return `${who(e.who)}: ${e.delta > 0 ? '+' : ''}${e.delta} ${t(this.session.itemName(e.item))}`;
      case 'money':
        return `${who(e.who)}: ${e.delta > 0 ? '+' : '−'}${this.session.moneyText(Math.abs(e.delta))} (${this.session.moneyText(e.current)})`;
      case 'trade': {
        const merchant = t(this.session.merchantName(e.merchant));
        if (e.paid > 0) return u('log.tradePaid', { merchant, sum: this.session.moneyText(e.paid) });
        if (e.paid < 0) return u('log.tradeGot', { merchant, sum: this.session.moneyText(-e.paid) });
        return u('log.tradeEven', { merchant });
      }
      case 'resource':
        return `${who(e.who)}: ${e.resource} ${e.delta > 0 ? '+' : ''}${e.delta} (${e.current})`;
      case 'condition':
        return u(e.added ? 'log.gains' : 'log.loses', { who: who(e.who), what: e.condition });
      case 'perk':
        return u('log.newPerk', { who: who(e.who), what: e.perk });
      case 'skill':
        return u('log.risesTo', { who: who(e.who), skill: t(this.session.skillName(e.skill)), n: e.value });
      case 'clue':
        return u('log.clue', { state: u(`clue.${e.state}`), clue: t(this.session.clueLabel(e.clue)) });
      case 'goal':
        return u('log.goal', { goal: this.goalName(e.goal), progress: e.progress, required: e.required });
      case 'act':
        return `${u('log.act', { act: e.act })}${e.text !== undefined ? `: ${t(e.text)}` : ''}`;
      case 'event':
        return e.text !== undefined ? t(e.text) : u('log.event', { event: e.event });
      case 'ending':
        return u('log.ending', { ending: e.ending });
      case 'down':
        return u('log.collapses', { who: who(e.who), resource: e.resource });
      case 'warning':
        return u('log.warning', { message: e.message });
      case 'ability':
        return `${who(e.who)}: ${e.ability}`;
      case 'combat':
        switch (e.phase) {
          case 'start':
            return u('log.combatBegins');
          case 'round':
            return u('combat.round', { n: e.round });
          case 'guard':
            return u('log.guards', { who: who(e.who ?? '') });
          case 'reload':
            return u('log.reloads', { who: t(this.session.participantName(e.who ?? '')) });
          case 'enemy-down':
            return u('log.isDown', { who: t(this.session.participantName(e.who ?? '')) });
          case 'enemy-out':
            return u('log.isOut', { who: t(this.session.participantName(e.who ?? '')) });
          case 'fled':
            return u('log.getsAway');
          case 'flee-failed':
            return u('log.failsToGetAway', { who: who(e.who ?? '') });
          case 'victory':
            return u('log.victory');
          case 'defeat':
            return u('log.defeat');
          case 'flee':
            return u('log.fled');
        }
        return '';
      case 'attack': {
        const name = (id: string) => t(this.session.participantName(id));
        return `${name(e.attacker)} → ${name(e.target)}: ${t(e.weapon)} ${e.roll} ${vs} ${e.chance} → ${u(`degree.${e.degree}`)}${e.damage > 0 ? `, ${e.damage} ${e.flat ? u('combat.flatHarm') : e.resource}` : ''}${e.rounds !== undefined ? ` (${u('log.roundsLeft', { n: e.rounds })})` : ''}${e.empty ? ` (${u('log.empty')})` : ''}`;
      }
      case 'flag':
      case 'counter':
        return '';
    }
    return '';
  }
}
