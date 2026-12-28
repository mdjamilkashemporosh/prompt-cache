import { randomUUID } from "node:crypto";
import { Router } from "express";
import { ask, cost } from "../llm/llm.service.js";
import { SYSTEM_PROMPT } from "../llm/prompt.js";

export const chatRouter = Router();

chatRouter.post("/", async (req, res) => {
  const question: unknown = req.body?.question;
  if (typeof question !== "string" || !question.trim() || question.length > 2000) {
    res.status(400).json({ error: "Enter a question of 1–2000 characters" });
    return;
  }
  const bypassCache = req.body.bypassCache;
  if (bypassCache !== undefined && typeof bypassCache !== "boolean") {
    res.status(400).json({ error: "bypassCache must be a boolean" });
    return;
  }
  const system = bypassCache ? `ID ${randomUUID()}\n${SYSTEM_PROMPT}` : SYSTEM_PROMPT;
  const { text, usage } = await ask(system, question);
  res.json({ answer: text, usage, costUsd: cost(usage) });
});
