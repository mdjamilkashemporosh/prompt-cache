import test from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scenarioInput, SCENARIOS } from "../src/modules/llm/prompt.js";

process.env.QUOTA_DB = ":memory:";
const { Quotas, quotas } = await import("../src/modules/llm/budget.js");

process.env.DEEPSEEK_API_KEY = "mock";
process.env.APP_TOKEN = "a".repeat(32);
const { readUsage, cost } = await import("../src/modules/llm/llm.service.js");
const { compareCaching } = await import("../src/modules/eval/eval.service.js");
const { app } = await import("../src/app.js");

test("raw and normalized usage agree, including explicit zero hits", () => {
  const usage = { hit: 0, miss: 100, output: 5 };
  assert.deepEqual(readUsage({ prompt_tokens: 100, prompt_cache_hit_tokens: 0,
    prompt_cache_miss_tokens: 100, completion_tokens: 5 }), usage);
  assert.deepEqual(readUsage(undefined, { input_tokens: 100, output_tokens: 5,
    input_token_details: { cache_read: 0 } }), usage);
  assert.equal(cost(usage), 18 / 1e6);
  assert.equal(cost({ hit: 1000, miss: 0, output: 0 }), 3 / 1e6);
});

test("missing, negative, fractional and inconsistent counts fail", () => {
  const base = { prompt_tokens: 10, completion_tokens: 2 };
  assert.throws(() => readUsage(base));
  for (const hit of [-1, 1.5, NaN, 11]) {
    assert.throws(() => readUsage({ ...base, prompt_cache_hit_tokens: hit }));
  }
  assert.throws(() => readUsage({ ...base, prompt_cache_hit_tokens: 5, prompt_cache_miss_tokens: 6 }));
});

test("fresh rounds reverse order and measure delayed hits", async () => {
  const seen = new Map<string, number>();
  const report = await compareCaching(4, new AbortController().signal, async system => {
    const count = seen.get(system) ?? 0;
    seen.set(system, count + 1);
    const hit = count >= 2 ? 90 : 0;
    return { text: "", usage: { hit, miss: 100 - hit, output: 1 } };
  }, 0);
  assert.equal(seen.size, 28);
  assert.equal(report.samples.length, 48);
  assert.equal(report.samples[12].strategy, "cached");
  assert.equal(report.cold["cache hit"], 0);
  assert.equal(report.warmup["cache hit"], 0);
  assert.equal(report.later["hit rate %"], 90);
  assert.equal(report.cached["hit rate %"], 60);
  assert.equal(report.saved.fullPriceTokens, "60.0%");
  assert.ok(report.cached["p95 ms"] >= report.cached["p50 ms"]);
});

test("a shared prefix does not imply hits", async () => {
  const report = await compareCaching(1, new AbortController().signal, async () =>
    ({ text: "", usage: { hit: 0, miss: 100, output: 0 } }), 0);
  assert.equal(report.saved.totalCost, "0.0%");
  assert.equal(report.later["cache hit"], 0);
});

test("cancellation stops further dispatch", async () => {
  let calls = 0;
  const controller = new AbortController();
  await assert.rejects(compareCaching(1, controller.signal, async () => {
    calls++;
    controller.abort();
    return { text: "", usage: { hit: 0, miss: 10, output: 1 } };
  }, 0), { name: "AbortError" });
  assert.equal(calls, 1);
});

test("shared reservations protect quota and persist across restart", t => {
  const dir = mkdtempSync(join(tmpdir(), "quota-"));
  const path = join(dir, "db");
  t.after(() => rmSync(dir, { recursive: true }));
  const a = new Quotas(path, 12);
  const b = new Quotas(path, 12);
  assert.throws(() => a.reserve("too-big", 48, 1000, 0), { status: 429 });
  a.reserve("run", 12, 1000, 0);
  assert.throws(() => b.reserve("second", 1, 1000, 0), { status: 429 });
  assert.throws(() => b.consume(undefined, 0), { status: 429 });
  a.consume("run", 1);
  b.release("run");
  assert.throws(() => a.consume("run", 2), { status: 409 });
  assert.equal(a.retryAfter("chat", 1, 10000, 0), 0);
  a.close();
  b.close();
  const c = new Quotas(path, 12);
  assert.equal(c.retryAfter("chat", 1, 10000, 1), 10);
  assert.equal(c.retryAfter("chat", 1, 10000, 10000), 0);
  assert.throws(() => c.reserve("full", 12, 1000, 2), { status: 429 });
  c.reserve("unused", 11, 1000, 2);
  c.reserve("expired", 11, 1000, 1003);
  c.close();
});

test("midnight resets usage without losing a reservation", () => {
  const q = new Quotas(":memory:", 2);
  q.reserve("night", 2, 5000, 86_399_000);
  q.consume("night", 86_399_500);
  q.consume(undefined, 86_400_000);
  assert.throws(() => q.consume(undefined, 86_400_001), { status: 429 });
  q.consume("night", 86_400_002);
  q.close();
});

test("each scenario compares matched questions and identical histories", async () => {
  assert.ok(scenarioInput("short", 0).system.length < scenarioInput("standard", 0).system.length);
  assert.ok(scenarioInput("long", 0).system.length > scenarioInput("standard", 0).system.length);
  assert.match(scenarioInput("documents", 0).system, /<document/);
  for (const scenario of SCENARIOS) {
    const inputs: unknown[] = [];
    await compareCaching(1, new AbortController().signal, async (system, question, signal, id, history) => {
      inputs.push([system.slice(system.indexOf("\n")), question, history]);
      assert.equal(history?.length, scenario === "conversation" ? ((inputs.length - 1) % 6) * 2 : 0);
      return { text: "", usage: { hit: 0, miss: 1, output: 0 } };
    }, 0, scenario);
    assert.deepEqual(inputs.slice(0, 6), inputs.slice(6));
  }
});

test("upstream error text stays private", async () => {
  const { errorHandler } = await import("../src/middleware/error.js");
  let output: unknown;
  const res = { status() { return this; }, json(body: unknown) { output = body; } };
  errorHandler({ status: 401, message: "sensitive details" }, {} as never, res as never, () => {});
  assert.deepEqual(output, { error: "Request failed" });
});


// Exercise Express and the real JSON parser without opening a TCP listener.
function post(route: string, body: object, token = process.env.APP_TOKEN) {
  const req = new IncomingMessage(new Socket());
  const json = JSON.stringify(body);
  req.method = "POST";
  req.url = "/api/" + route;
  req.headers = { authorization: "Bearer " + token, "content-type": "application/json",
    "content-length": String(Buffer.byteLength(json)) };
  const res = new ServerResponse(req);
  return new Promise<number>(resolve => {
    res.end = () => { resolve(res.statusCode); return res; };
    app(req, res);
    req.push(Buffer.from(json));
    req.push(null);
  });
}

test("chat bypass changes only the selected request prefix", async t => {
  const systems: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    systems.push(JSON.parse(init.body).messages[0].content);
    return Response.json({ id: "mock", model: "deepseek-flash",
      choices: [{ index: 0, message: { role: "assistant", content: "ok" }, finish_reason: "stop" }],
      usage: { prompt_tokens: 100, completion_tokens: 2, total_tokens: 102,
        prompt_cache_hit_tokens: 0, prompt_cache_miss_tokens: 100 } });
  });
  const question = "What is the policy?";
  assert.equal(await post("chat", { question, bypassCache: "false" }), 400);
  for (const bypassCache of [undefined, true, true, false]) {
    assert.equal(await post("chat", { question, bypassCache }), 200);
  }
  assert.equal(systems.length, 4);
  assert.equal(systems[0], systems[3]);
  assert.notEqual(systems[1], systems[2]);
  for (const system of systems.slice(1, 3)) {
    assert.match(system, /^ID [a-f0-9-]{36}\n/);
    assert.ok(system.endsWith(systems[0]));
  }
});

test("API rejects unauthorized, oversized and excessive requests before dispatch", async () => {
  assert.equal(await post("chat", {}, "wrong"), 401);
  assert.equal(await post("eval", {}, "wrong"), 401);
  assert.equal(await post("chat", { question: "a".repeat(2001) }), 400);
  const runId = crypto.randomUUID();
  quotas.reserve(runId, 12, 10000);
  assert.equal(await post("eval/cancel", { runId }), 204);
  assert.equal(quotas.active(runId), false);
  assert.equal(await post("eval", { scenario: "unknown" }), 400);
  for (let i = 0; i < 3; i++) assert.equal(await post("eval", { rounds: 99 }), 400);
  assert.equal(await post("eval", { rounds: 99 }), 429);
});
