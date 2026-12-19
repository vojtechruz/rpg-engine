import { TestBed } from '@angular/core/testing';
import type { LogEntry } from '@rpg-engine/core';
import { SettingsService } from '../settings/settings.service';
import { NarratorService, linesAfterAction, narrationLines } from './narrator.service';

class FakeUtterance {
  lang = '';
  voice: unknown;
  rate = 1;
  volume = 1;
  onend: (() => void) | undefined;
  onerror: (() => void) | undefined;
  constructor(readonly text: string) {}
}

const voices = [
  { voiceURI: 'en-1', lang: 'en-US', name: 'English', default: true, localService: true },
  { voiceURI: 'cs-1', lang: 'cs-CZ', name: 'Czech', default: false, localService: true },
] as unknown as SpeechSynthesisVoice[];

describe('NarratorService', () => {
  const spoken: FakeUtterance[] = [];
  let cancelled = 0;

  beforeEach(() => {
    spoken.length = 0;
    cancelled = 0;
    localStorage.clear();
    Object.assign(globalThis, {
      speechSynthesis: {
        speak: (u: FakeUtterance) => spoken.push(u),
        cancel: () => cancelled++,
        getVoices: () => voices,
        addEventListener: () => undefined,
      },
      SpeechSynthesisUtterance: FakeUtterance,
    });
  });

  it('picks narration entries and act intros out of a log batch', () => {
    const entries: LogEntry[] = [
      { t: 0, kind: 'act', act: 'act-1', text: { cs: 'intro' }, audio: { cs: 'audio/cs/intro.mp3', en: 'audio/en/intro.mp3' } },
      { t: 0, kind: 'text', text: 'x' },
      { t: 0, kind: 'narration', text: { cs: 'a' }, audio: 'audio/a.mp3' },
      { t: 0, kind: 'narration', text: { cs: 'b' } },
      { t: 0, kind: 'act', act: 'act-2' },
    ] as LogEntry[];
    expect(narrationLines(entries)).toEqual([
      { text: { cs: 'intro' }, audio: { cs: 'audio/cs/intro.mp3', en: 'audio/en/intro.mp3' } },
      { text: { cs: 'a' }, audio: 'audio/a.mp3' },
      { text: { cs: 'b' } },
    ]);
  });

  it('reads an ending last, with the recording the ending names', () => {
    const endings = [
      { id: 'won', text: { cs: 'konec' }, narration: { cs: 'audio/cs/ending-won.mp3', en: 'audio/en/ending-won.mp3' } },
      { id: 'lost', text: { cs: 'prohra' } },
    ];
    const entries = [
      { t: 0, kind: 'narration', text: { cs: 'a' }, audio: 'audio/a.mp3' },
      { t: 0, kind: 'ending', ending: 'won' },
    ] as LogEntry[];
    // The recording goes with the text: without it the browser's voice would read a recorded ending.
    expect(linesAfterAction(entries, 'won', endings)).toEqual([
      { text: { cs: 'a' }, audio: 'audio/a.mp3' },
      { text: { cs: 'konec' }, audio: { cs: 'audio/cs/ending-won.mp3', en: 'audio/en/ending-won.mp3' } },
    ]);
    // An ending without a recording is still read, from its text.
    expect(linesAfterAction([{ t: 0, kind: 'ending', ending: 'lost' }] as LogEntry[], 'lost', endings)).toEqual([{ text: { cs: 'prohra' } }]);
    // An action after the scenario has ended does not read the ending again.
    expect(linesAfterAction([{ t: 0, kind: 'narration', text: { cs: 'b' } }] as LogEntry[], 'won', endings)).toEqual([{ text: { cs: 'b' } }]);
  });

  it('reads lines in order with the voice for the current language', async () => {
    const narrator = TestBed.inject(NarratorService);
    expect(narrator.supported).toBe(true);
    expect(narrator.voiceFor('cs')?.voiceURI).toBe('cs-1');
    narrator.narrate([{ text: { cs: 'První', en: 'First' } }, { text: { cs: 'Druhá' } }]);
    await Promise.resolve();
    expect(narrator.current()).toBe('První');
    expect(spoken.map((u) => u.text)).toEqual(['První']);
    expect(spoken[0]?.lang).toBe('cs-CZ');
    spoken[0]?.onend?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(spoken.map((u) => u.text)).toEqual(['První', 'Druhá']);
    expect(narrator.current()).toBe('Druhá');
    spoken[1]?.onend?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(narrator.current()).toBeUndefined();
  });

  it('stays silent when audio is off and stops when it is turned off', async () => {
    const settings = TestBed.inject(SettingsService);
    const narrator = TestBed.inject(NarratorService);
    narrator.say('Hello');
    await Promise.resolve();
    expect(spoken.length).toBe(1);
    settings.updateNarrator({ audio: false });
    TestBed.tick();
    expect(cancelled).toBeGreaterThan(0);
    expect(narrator.current()).toBeUndefined();
    narrator.say('Again');
    await Promise.resolve();
    expect(spoken.length).toBe(1);
  });
});
