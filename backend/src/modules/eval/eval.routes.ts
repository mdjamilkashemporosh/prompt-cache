import { randomUUID } from "node:crypto";
import { Router, type RequestHandler } from "express";
import { quotas } from "../llm/budget.js";
import { QUESTIONS, SCENARIOS } from "../llm/prompt.js";
import { compareCaching } from "./eval.service.js";

export const evalRouter = Router();
const controllers = new Map<string, AbortController>();
const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);

export const cancelBenchmark: RequestHandler = (req, res) => {
  const id = req.body?.runId;
  if (!validId(id)) {
    res.status(400).json({ error: "Invalid run ID" });
    return;
  }
  quotas.release(id);
  controllers.get(id)?.abort();
  res.sendStatus(204);
};

evalRouter.post("/", async (req, res) => {
  const rounds = req.body?.rounds ?? 1;
  const scenario = req.body?.scenario ?? "standard";
  const id = req.body?.runId ?? randomUUID();
  if ((rounds !== 1 && rounds !== 4) || !SCENARIOS.includes(scenario) || !validId(id)) {
    res.status(400).json({ error: "Invalid benchmark options" });
    return;
  }
  const timeout = rounds * 110_000;
  quotas.reserve(id, rounds * 2 * QUESTIONS.length, timeout + 5000);
  const controller = new AbortController();
  controllers.set(id, controller);
  res.once("close", () => controller.abort());
  const deadline = setTimeout(() => controller.abort("timeout"), timeout);
  // A cancellation may reach a different worker sharing the same database.
  const poll = setInterval(() => {
    try {
      if (!quotas.active(id)) controller.abort();
    } catch {
      controller.abort();
    }
  }, 500);
  try {
    const report = await compareCaching(rounds, controller.signal, undefined, 3000, scenario, id);
    controller.signal.throwIfAborted();
    res.json(report);
  } catch (error) {
    if (!controller.signal.aborted) throw error;
    const timedOut = controller.signal.reason === "timeout";
    if (!res.destroyed) res.status(timedOut ? 504 : 409).json({
      error: timedOut ? "Benchmark timed out" : "Benchmark cancelled",
    });
  } finally {
    clearInterval(poll);
    clearTimeout(deadline);
    controllers.delete(id);
    quotas.release(id);
  }
});
