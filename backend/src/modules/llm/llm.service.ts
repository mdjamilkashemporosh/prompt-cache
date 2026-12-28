import { ChatDeepSeek } from "@langchain/deepseek";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { MODEL, PRICE } from "../../config/index.js";

const model = new ChatDeepSeek({
  model: MODEL,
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
export async function ask(system: string, question: string) {
  const res = await model.invoke([
    new SystemMessage(system),
    new HumanMessage(question),
  ]);

  const input = res.usage_metadata?.input_tokens ?? 0;
  const raw = res.response_metadata?.usage as
    | { prompt_cache_hit_tokens?: number }
    | undefined;
  const hit =
    raw?.prompt_cache_hit_tokens ??
    res.usage_metadata?.input_token_details?.cache_read ??
    0;

  const usage: Usage = {
    hit,
    miss: input - hit,
    output: res.usage_metadata?.output_tokens ?? 0,
  };
  return { text: res.text, usage };
}

export const cost = (u: Usage) =>
  (u.hit * PRICE.hit + u.miss * PRICE.miss + u.output * PRICE.output) / 1e6;
