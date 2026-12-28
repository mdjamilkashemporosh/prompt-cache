import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { ask, cost, type Usage } from "../llm/llm.service.js";
import { scenarioInput, QUESTIONS, type Scenario } from "../llm/prompt.js";

type Strategy = "noCache" | "cached";
interface Sample extends Usage {
  strategy: Strategy;
  round: number;
  question: number;
  ms: number;
}

function summarize(samples: Sample[]) {
  const total = samples.reduce((sum, s) => ({
    hit: sum.hit + s.hit, miss: sum.miss + s.miss, output: sum.output + s.output,
  }), { hit: 0, miss: 0, output: 0 });
  const times = samples.map(s => s.ms).sort((a, b) => a - b);
  const percentile = (p: number) => times[Math.ceil(times.length * p) - 1];
  const input = total.hit + total.miss;
  return {
    "input tokens": input,
    "cache hit": total.hit,
    "cache miss": total.miss,
    "hit rate %": +(100 * total.hit / input).toFixed(1),
    "output tokens": total.output,
    "input USD": cost({ ...total, output: 0 }),
    "output USD": cost({ hit: 0, miss: 0, output: total.output }),
    "cost USD": cost(total),
    "avg ms": Math.round(times.reduce((a, b) => a + b, 0) / times.length),
    "p50 ms": percentile(.5),
    "p95 ms": percentile(.95),
  };
}

const saved = (before: number, after: number) =>
  before ? `${((1 - after / before) * 100).toFixed(1)}%` : "N/A";

export async function compareCaching(rounds: 1 | 4, signal: AbortSignal, invoke = ask, delay = 3000,
  scenario: Scenario = "standard", runId?: string) {
  const samples: Sample[] = [];
  for (let round = 1; round <= rounds; round++) {
    const sharedId = randomUUID();
    const order: Strategy[] = ["noCache", "cached"];
    if (round % 2 === 0) order.reverse();
    for (const strategy of order) {
      for (const [index, question] of QUESTIONS.entries()) {
        if (samples.length) await sleep(delay, undefined, { signal });
        signal.throwIfAborted();
        const id = strategy === "cached" ? sharedId : randomUUID();
        const { system, history } = scenarioInput(scenario, index);
        const start = performance.now();
        const { usage } = await invoke(`ID ${id}\n${system}`, question, signal, runId, history);
        samples.push({ strategy, round, question: index + 1, ...usage,
          ms: Math.round(performance.now() - start) });
      }
    }
  }
  const noCache = summarize(samples.filter(s => s.strategy === "noCache"));
  const shared = samples.filter(s => s.strategy === "cached");
  const cached = summarize(shared);
  // Keep zero-hit requests in the later group to avoid selection bias.
  return {
    scenario, samples, noCache, cached,
    cold: summarize(shared.filter(s => s.question === 1)),
    warmup: summarize(shared.filter(s => s.question === 2)),
    later: summarize(shared.filter(s => s.question > 2)),
    saved: {
      fullPriceTokens: saved(noCache["cache miss"], cached["cache miss"]),
      totalCost: saved(noCache["cost USD"], cached["cost USD"]),
    },
  };
}
