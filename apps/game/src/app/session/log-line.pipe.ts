import { Pipe, PipeTransform, inject } from '@angular/core';
import { resolveText, type LocalizedText } from '@rpg-engine/content-schema';
import type { LogEntry } from '@rpg-engine/core';
import { LanguageService } from '../content/language.service';
import { GameSessionService } from './game-session.service';

/** Renders a structured log entry as one line of text in the current language. */
@Pipe({ name: 'logLine', pure: false })
export class LogLinePipe implements PipeTransform {
  private readonly session = inject(GameSessionService);
  private readonly language = inject(LanguageService);

  transform(e: LogEntry): string {
    const t = (x: LocalizedText | undefined) => (x === undefined ? '' : resolveText(x, this.language.current(), this.language.fallback()));
    const who = (id: string) => t(this.session.characterName(id));
    switch (e.kind) {
      case 'text':
        return t(e.text);
      case 'narration':
        return `“${t(e.text)}”`;
      case 'move':
        return `→ ${t(this.session.locationName(e.location))}`;
      case 'check':
        return `${who(e.check.rollerId)}: ${t(this.session.skillName(e.check.skill))} ${e.check.roll} vs ${e.check.target} → ${e.check.degree}${e.text !== undefined ? `. ${t(e.text)}` : ''}`;
      case 'item':
        return `${who(e.who)}: ${e.delta > 0 ? '+' : ''}${e.delta} ${t(this.session.itemName(e.item))}`;
      case 'resource':
        return `${who(e.who)}: ${e.resource} ${e.delta > 0 ? '+' : ''}${e.delta} (${e.current})`;
      case 'condition':
        return `${who(e.who)}: ${e.added ? 'gains' : 'loses'} ${e.condition}`;
      case 'perk':
        return `${who(e.who)}: new perk ${e.perk}`;
      case 'skill':
        return `${who(e.who)}: ${t(this.session.skillName(e.skill))} rises to ${e.value}`;
      case 'clue':
        return `Clue ${e.state}: ${e.clue}`;
      case 'goal':
        return `Goal ${e.goal}: ${e.progress}/${e.required}`;
      case 'act':
        return `Act ${e.act}${e.text !== undefined ? `: ${t(e.text)}` : ''}`;
      case 'event':
        return e.text !== undefined ? t(e.text) : `Event ${e.event}`;
      case 'ending':
        return `Ending: ${e.ending}`;
      case 'down':
        return `${who(e.who)} collapses (${e.resource})`;
      case 'warning':
        return `Warning: ${e.message}`;
      case 'ability':
        return `${who(e.who)}: ${e.ability}`;
      case 'combat':
        switch (e.phase) {
          case 'start':
            return 'Combat begins';
          case 'round':
            return `Round ${e.round}`;
          case 'guard':
            return `${who(e.who ?? '')} guards`;
          case 'enemy-down':
            return `${t(this.session.participantName(e.who ?? ''))} is down`;
          case 'fled':
            return 'The party gets away';
          case 'flee-failed':
            return `${who(e.who ?? '')} fails to get away`;
          case 'victory':
            return 'Victory';
          case 'defeat':
            return 'Defeat';
          case 'flee':
            return 'Fled';
        }
        return '';
      case 'attack': {
        const name = (id: string) => t(this.session.participantName(id));
        return `${name(e.attacker)} → ${name(e.target)}: ${t(e.weapon)} ${e.roll} vs ${e.chance} → ${e.degree}${e.damage > 0 ? `, ${e.damage} ${e.resource}` : ''}`;
      }
      case 'flag':
      case 'counter':
        return '';
    }
    return '';
  }
}
