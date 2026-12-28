import { authenticate, limit } from "./middleware/access.js";
import express from "express";
import { errorHandler } from "./middleware/error.js";
import { chatRouter } from "./modules/chat/chat.routes.js";
import { cancelBenchmark, evalRouter } from "./modules/eval/eval.routes.js";

export const app = express();

app.use(authenticate, express.json({ limit: "16kb" }));
app.use("/api/chat", limit(20, 60_000), chatRouter);
app.post("/api/eval/cancel", cancelBenchmark);
app.use("/api/eval", limit(4, 3600_000), evalRouter);
app.use(errorHandler);
