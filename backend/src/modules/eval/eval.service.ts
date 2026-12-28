import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { ask, cost, type Usage } from "../llm/llm.service.js";
import { SYSTEM_PROMPT, QUESTIONS } from "../llm/prompt.js";

/** Runs every question and totals the usage. Same code for both strategies. */
async function run(buildSystem: () => string) {
  const total: Usage = { hit: 0, miss: 0, output: 0 };
  let ms = 0;

  for (const q of QUESTIONS) {
    const start = performance.now();
    const { usage } = await ask(buildSystem(), q);
    ms += performance.now() - start;

    total.hit += usage.hit;
    total.miss += usage.miss;
    total.output += usage.output;
    await sleep(3000); // the cache needs a few seconds to be written
  }
  return { ...total, avgMs: ms / QUESTIONS.length };
}

const row = (r: Awaited<ReturnType<typeof run>>) => ({
  "input tokens": r.hit + r.miss,
  "cache hit": r.hit,
  "cache miss": r.miss,
  "hit rate %": +((r.hit / (r.hit + r.miss)) * 100).toFixed(1),
  "output tokens": r.output,
  "cost USD": +cost(r).toFixed(6),
  "avg ms": Math.round(r.avgMs),
});

const saved = (before: number, after: number) =>
  `${((1 - after / before) * 100).toFixed(1)}%`;

export async function compareCaching() {
  const runId = randomUUID(); // makes each eval start with a cold cache

  // Baseline: a new ID at the START of every prompt breaks the cache.
  const noCache = await run(() => `ID ${randomUUID()}\n${SYSTEM_PROMPT}`);
  // Cached: identical prefix on every call.
  const cached = await run(() => `ID ${runId}\n${SYSTEM_PROMPT}`);

  return {
    noCache: row(noCache),
    cached: row(cached),
    saved: {
      fullPriceTokens: saved(noCache.miss, cached.miss),
      totalCost: saved(cost(noCache), cost(cached)),
    },
  };
}
