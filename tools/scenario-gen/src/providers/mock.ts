import type { FilesOutput } from '../output.js';
import type { Provider, ProviderRequest, ProviderResponse } from './types.js';

const zero = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

/** Wraps a files answer as a provider response. */
export function answer(output: FilesOutput, stopReason = 'end_turn'): ProviderResponse {
  return { text: JSON.stringify(output), stopReason, model: 'mock', usage: zero };
}

/**
 * A provider that answers from a script: one function per round. Tests use
 * it to drive the repair loop without the network.
 */
export function scripted(rounds: Array<(request: ProviderRequest) => ProviderResponse>): Provider & { requests: ProviderRequest[] } {
  const requests: ProviderRequest[] = [];
  return {
    id: 'scripted',
    requests,
    async generate(request) {
      requests.push(request);
      const round = rounds[requests.length - 1];
      if (!round) throw new Error(`the script has only ${rounds.length} round(s)`);
      return round(request);
    },
  };
}

/**
 * Copies the example scenario under the new id. Produces nothing new, but
 * exercises the whole pipeline (prompt, parsing, validation, writing)
 * without an API key.
 */
export const mock: Provider = {
  id: 'mock',
  async generate(request: ProviderRequest): Promise<ProviderResponse> {
    const { scenarioId, exampleFiles } = request.context;
    const files = Object.entries(exampleFiles).map(([path, content]) => ({
      path,
      content: path === 'scenario.yaml' ? content.replace(/^id: .*$/m, `id: ${scenarioId}`) : content,
    }));
    return answer({ files, notes: 'mock: the example scenario under the requested id' });
  },
};
