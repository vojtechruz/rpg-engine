import type { Sources } from '@rpg-engine/content-schema';

export interface Turn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ProviderRequest {
  system: string;
  turns: Turn[];
  /** Hints the mock provider needs; the real model only sees system and turns. */
  context: { scenarioId: string; exampleFiles: Sources };
}

export interface ProviderOptions {
  model?: string | undefined;
  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max' | undefined;
  maxTokens?: number | undefined;
  log?: ((line: string) => void) | undefined;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export interface ProviderResponse {
  /** The model's reply, expected to be the JSON of `FilesOutput`. */
  text: string;
  stopReason: string;
  refusal?: { category: string | null; explanation: string | null } | undefined;
  model: string;
  usage: Usage;
}

export interface Provider {
  id: string;
  generate(request: ProviderRequest, options: ProviderOptions): Promise<ProviderResponse>;
}
