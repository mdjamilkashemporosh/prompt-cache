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
  "avg ms": number;
}

export interface EvalResponse {
  noCache: EvalRow;
  cached: EvalRow;
  saved: {
    fullPriceTokens: string;
    totalCost: string;
  };
}

/** Calls a JSON endpoint on the backend through the Next.js rewrite proxy. */
export async function postJson<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Can't reach the API. Make sure the backend is running on port 3000.",
    );
  }

  const data: unknown = await res.json().catch(() => null);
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
