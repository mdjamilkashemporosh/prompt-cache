export interface Usage {
  hit: number;
  miss: number;
  output: number;
}

export interface ChatResponse {
  answer: string;
  usage: Usage;
  costUsd: number;
}

export interface EvalRow {
  "input tokens": number;
  "cache hit": number;
  "cache miss": number;
  "hit rate %": number;
  "output tokens": number;
  "cost USD": number;
  "input USD": number;
  "output USD": number;
  "p50 ms": number;
  "p95 ms": number;
  "avg ms": number;
}

export interface EvalResponse {
  noCache: EvalRow;
  cached: EvalRow;
  cold: EvalRow;
  warmup: EvalRow;
  later: EvalRow;
  samples: (Usage & {
    strategy: "noCache" | "cached";
    round: number;
    question: number;
    ms: number;
  })[];
  saved: {
    fullPriceTokens: string;
    totalCost: string;
  };
}

let appToken = "";
export function setAppToken(value: string) {
  appToken = value.trim();
}

/** Calls a JSON endpoint on the backend through the Next.js rewrite proxy. */
export async function postJson<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  if (!appToken) throw new Error("Enter the app token in Settings to continue.");
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      signal,
      keepalive: path === "/api/eval/cancel",
      headers: { Authorization: `Bearer ${appToken}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    signal?.throwIfAborted();
    throw new Error(
      "Can't reach the API. Make sure the backend is running on port 3000.",
    );
  }

  const data: unknown = await res.json().catch(() => null);
  signal?.throwIfAborted();
  if (!res.ok) {
    const message =
      typeof data === "object" && data !== null && "error" in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const formatCost = (value: number) => `$${value.toFixed(6)}`;

export const formatNumber = (value: number) =>
  value.toLocaleString("en-US");
