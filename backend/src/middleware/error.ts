import type { ErrorRequestHandler } from "express";

export class PublicError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof PublicError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err?.type === "entity.parse.failed" || err?.type === "entity.too.large") {
    res.status(err.type === "entity.too.large" ? 413 : 400).json({ error: "Invalid or oversized JSON" });
    return;
  }
  console.error("API request failed", err?.name, err?.status);
  res.status(500).json({ error: "Request failed" });
};
