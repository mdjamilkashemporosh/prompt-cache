import { quotas } from "./budget.js";
import { ChatDeepSeek } from "@langchain/deepseek";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { MODEL, PRICE } from "../../config/index.js";

const model = new ChatDeepSeek({
  model: MODEL,
  timeout: 20_000,
  maxRetries: 0,
  temperature: 0,
  maxTokens: 150,
  modelKwargs: { thinking: { type: "disabled" } },
});

export interface Usage {
  hit: number;
  miss: number;
  output: number;
}

/**
 * DeepSeek caches automatically, matching from the START of the prompt.
 * So: stable content first (system), changing content last (question).
 */
export async function ask(system: string, question: string, signal?: AbortSignal, runId?: string, history: ["user" | "assistant", string][] = []) {
  signal?.throwIfAborted();
  quotas.consume(runId);
  const res = await model.invoke([
    new SystemMessage(system),
    ...history,
    new HumanMessage(question),
  ], { signal });

  return { text: res.text, usage: readUsage(res.response_metadata?.usage as RawUsage | undefined, res.usage_metadata) };
}

interface RawUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_cache_hit_tokens?: number;
  prompt_cache_miss_tokens?: number;
}

interface NormalizedUsage {
  input_tokens?: number;
  output_tokens?: number;
  input_token_details?: { cache_read?: number };
}

function tokens(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("Missing or invalid token usage");
  }
  return value;
}

export function readUsage(raw?: RawUsage, normalized?: NormalizedUsage): Usage {
  const input = tokens(raw?.prompt_tokens ?? normalized?.input_tokens);
  const hit = tokens(raw?.prompt_cache_hit_tokens ?? normalized?.input_token_details?.cache_read);
  const miss = tokens(raw?.prompt_cache_miss_tokens ?? input - hit);
  const output = tokens(raw?.completion_tokens ?? normalized?.output_tokens);
  if (!input || hit + miss !== input) throw new Error("Inconsistent token usage");
  return { hit, miss, output };
}

export const cost = (u: Usage) =>
  (u.hit * PRICE.hit + u.miss * PRICE.miss + u.output * PRICE.output) / 1e6;
