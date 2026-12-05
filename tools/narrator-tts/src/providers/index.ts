import { azure } from './azure.js';
import { elevenlabs } from './elevenlabs.js';
import { google } from './google.js';
import { mock } from './mock.js';
import { piper } from './piper.js';
import type { Provider } from './types.js';

export const PROVIDERS: Record<string, Provider> = { elevenlabs, google, azure, piper, mock };

export function providerById(id: string): Provider {
  const p = PROVIDERS[id];
  if (!p) throw new Error(`unknown provider "${id}"; choose one of ${Object.keys(PROVIDERS).join(', ')}`);
  return p;
}

export * from './types.js';
