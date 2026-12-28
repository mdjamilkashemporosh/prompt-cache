import { Router } from "express";
import { compareCaching } from "./eval.service.js";

export const evalRouter = Router();

evalRouter.post("/", async (_req, res) => {
  res.json(await compareCaching());
});
