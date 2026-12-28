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
  const { text, usage } = await ask(SYSTEM_PROMPT, question);
  res.json({ answer: text, usage, costUsd: cost(usage) });
});
