import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { FilesOutput } from '../output.js';
import type { Provider, ProviderOptions, ProviderRequest, ProviderResponse } from './types.js';

export const DEFAULT_MODEL = 'claude-fable-5-2';

/**
 * Claude through the official SDK. Credentials come from the environment
 * (`ANTHROPIC_API_KEY`, or an `ant auth login` profile); nothing is read from
 * files. The system prompt is cached between repair rounds, the reply is
 * constrained to the files JSON, and a safety refusal falls back to the
 * server's default fallback model.
 */
export const claude: Provider = {
  id: 'claude',
  async generate(request: ProviderRequest, options: ProviderOptions): Promise<ProviderResponse> {
    const client = new Anthropic();
    const model = options.model ?? DEFAULT_MODEL;
    const stream = client.beta.messages.stream({
      model,
      max_tokens: options.maxTokens ?? 64000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: options.effort ?? 'high', format: zodOutputFormat(FilesOutput) },
      system: [{ type: 'text', text: request.system, cache_control: { type: 'ephemeral' } }],
      messages: request.turns.map((t) => ({ role: t.role, content: t.text })),
    });
    let chars = 0;
    stream.on('text', (delta) => {
      chars += delta.length;
      if (chars % 20000 < delta.length) options.log?.(`  … ${Math.round(chars / 1000)}k characters so far`);
    });
    const message = await stream.finalMessage();
    const text = message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
    const usage = message.usage;
    const response: ProviderResponse = {
      text,
      stopReason: message.stop_reason ?? 'unknown',
      model: message.model,
      usage: {
        inputTokens: usage.input_tokens,
        outputTokens: usage.output_tokens,
        cacheReadTokens: usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
      },
    };
    if (message.stop_reason === 'refusal') {
      const details = message.stop_details;
      response.refusal = { category: details?.category ?? null, explanation: details?.explanation ?? null };
    }
    return response;
  },
};
