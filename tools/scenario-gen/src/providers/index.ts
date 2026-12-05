import { claude } from './claude.js';
import { mock } from './mock.js';
import type { Provider } from './types.js';

export const PROVIDERS: Record<string, Provider> = { claude, mock };

export function providerById(id: string): Provider {
  const p = PROVIDERS[id];
  if (!p) throw new Error(`unknown provider "${id}"; choose one of ${Object.keys(PROVIDERS).join(', ')}`);
  return p;
}

export * from './types.js';
