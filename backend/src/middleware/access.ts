import { quotas } from "../modules/llm/budget.js";
import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";

export const authenticate: RequestHandler = (req, res, next) => {
  const token = process.env.APP_TOKEN;
  if (!token || token.length < 32) {
    res.status(503).json({ error: "Configure APP_TOKEN on the API server (32+ characters)" });
    return;
  }
  const expected = Buffer.from("Bearer " + token);
  const actual = Buffer.from(req.get("authorization") ?? "");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    res.status(401).json({ error: "Valid app token required" });
    return;
  }
  next();
};

// Shared credential, so apply one rolling quota across all clients per route.
export function limit(count: number, windowMs: number): RequestHandler {
  return (req, res, next) => {
    const wait = quotas.retryAfter(req.baseUrl.toLowerCase(), count, windowMs);
    if (wait) {
      res.set("Retry-After", String(wait));
      res.status(429).json({ error: "Request limit reached. Try again later." });
      return;
    }
    next();
  };
}
