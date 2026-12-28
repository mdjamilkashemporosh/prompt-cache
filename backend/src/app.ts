import express from "express";
import { errorHandler } from "./middleware/error.js";
import { chatRouter } from "./modules/chat/chat.routes.js";
import { evalRouter } from "./modules/eval/eval.routes.js";

export const app = express();

app.use(express.json());
app.use("/api/chat", chatRouter);
app.use("/api/eval", evalRouter);
app.use(errorHandler);
