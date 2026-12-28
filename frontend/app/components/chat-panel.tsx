"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  formatCost,
  formatNumber,
  postJson,
  type ChatResponse,
} from "../lib/api";
import { EXAMPLE_QUESTIONS } from "../lib/questions";
import { AlertIcon, BotIcon, SendIcon, TrashIcon, UserIcon } from "./icons";

interface Exchange {
  id: number;
  question: string;
  response: ChatResponse;
  bypassCache: boolean;
}

function hitRate(hit: number, miss: number) {
  const input = hit + miss;
  return input === 0 ? 0 : (hit / input) * 100;
}

function InspectorStat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-950/50">
      <dt className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
        {label}
      </dt>
      <dd
        className={`mt-0.5 font-mono text-sm font-medium ${
          accent
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-zinc-900 dark:text-zinc-100"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function ExchangeItem({ exchange }: { exchange: Exchange }) {
  const { answer, usage, costUsd } = exchange.response;
  const rate = hitRate(usage.hit, usage.miss);
  const hasHits = usage.hit > 0;

  return (
    <div className="animate-fade-up flex flex-col gap-3">
      <div className="flex justify-end gap-2">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-900 px-3.5 py-2 text-sm leading-6 text-white dark:bg-zinc-100 dark:text-zinc-900">
          {exchange.question}
        </div>
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
          <UserIcon className="h-3.5 w-3.5" />
        </div>
      </div>

      <div className="flex gap-2">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
          <BotIcon className="h-3.5 w-3.5" />
        </div>
        <div className="flex min-w-0 max-w-[85%] flex-col gap-2.5 rounded-2xl rounded-tl-md border border-zinc-200 bg-white px-3.5 py-2.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <p className="text-sm leading-6 text-zinc-800 dark:text-zinc-100">
            {answer}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium ${
                hasHits
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  hasHits ? "bg-emerald-500" : "bg-zinc-400"
                }`}
              />
              {rate.toFixed(1)}% cached
            </span>
            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              hit {formatNumber(usage.hit)}
            </span>
            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              miss {formatNumber(usage.miss)}
            </span>
            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              out {formatNumber(usage.output)}
            </span>
            {exchange.bypassCache && (
              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                Unique prefix · {(100 - rate).toFixed(1)}% uncached
              </span>
            )}
            <span className="ml-auto pl-2 font-mono text-zinc-500 dark:text-zinc-400">
              {formatCost(costUsd)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PendingExchange({ question }: { question: string }) {
  return (
    <div className="animate-fade-up flex flex-col gap-3">
      <div className="flex justify-end gap-2">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-900 px-3.5 py-2 text-sm leading-6 text-white dark:bg-zinc-100 dark:text-zinc-900">
          {question}
        </div>
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
          <UserIcon className="h-3.5 w-3.5" />
        </div>
      </div>
      <div className="flex gap-2">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
          <BotIcon className="h-3.5 w-3.5" />
        </div>
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-zinc-200 bg-white px-3.5 py-2.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
        >
          <span className="flex items-center gap-1">
            <span
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400"
              style={{ animationDelay: "-0.3s" }}
            />
            <span
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400"
              style={{ animationDelay: "-0.15s" }}
            />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
          </span>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            Thinking…
          </span>
        </div>
      </div>
    </div>
  );
}

export function ChatPanel() {
  const [bypassCache, setBypassCache] = useState(false);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const nextId = useRef(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [exchanges, loading]);

  const totals = exchanges.reduce(
    (acc, exchange) => {
      acc.hit += exchange.response.usage.hit;
      acc.miss += exchange.response.usage.miss;
      acc.output += exchange.response.usage.output;
      acc.cost += exchange.response.costUsd;
      return acc;
    },
    { hit: 0, miss: 0, output: 0, cost: 0 },
  );
  const sessionHitRate = hitRate(totals.hit, totals.miss);
  const hasMessages = exchanges.length > 0 || loading;
  const latest = exchanges.length > 0 ? exchanges[exchanges.length - 1] : null;

  async function ask(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setPendingQuestion(trimmed);
    setError(null);
    try {
      const response = await postJson<ChatResponse>("/api/chat", {
        question: trimmed,
        bypassCache,
      });
      setExchanges((prev) => [
        ...prev,
        { id: nextId.current++, question: trimmed, response, bypassCache },
      ]);
      setBypassCache(false);
      setQuestion((current) => (current.trim() === trimmed ? "" : current));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setPendingQuestion(null);
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  function clearChat() {
    if (loading) return;
    setExchanges([]);
    setError(null);
  }

  const latestUsage = latest?.response.usage;
  const latestRate = latestUsage
    ? hitRate(latestUsage.hit, latestUsage.miss)
    : 0;
  const latestInput = latestUsage ? latestUsage.hit + latestUsage.miss : 0;
  const latestShare =
    latestUsage && latestInput > 0
      ? Math.min(100, (latestUsage.hit / latestInput) * 100)
      : 0;

  return (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold tracking-tight">
            Playground
          </h1>
          <p className="hidden truncate text-xs text-zinc-500 dark:text-zinc-400 sm:block">
            Ask the ShopEasy agent and inspect cache usage per request.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-label="Bypass cache"
          aria-checked={bypassCache}
          aria-describedby="bypass-hint"
          disabled={loading}
          onClick={() => setBypassCache(!bypassCache)}
          className="ml-auto flex shrink-0 items-center gap-2.5 rounded-lg py-1 text-right focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 disabled:opacity-60"
        >
          <span>
            <span className="block text-xs font-medium">Bypass cache</span>
            <span id="bypass-hint" className="block text-[10px] text-zinc-500 dark:text-zinc-400">
              {bypassCache ? "Next send may cost more" : "Next message only"}
            </span>
          </span>
          <span aria-hidden="true" className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${bypassCache ? "bg-emerald-600" : "bg-zinc-300 dark:bg-zinc-600"}`}>
            <span className={`size-4 rounded-full bg-white shadow-sm transition-transform ${bypassCache ? "translate-x-4" : ""}`} />
          </span>
        </button>
        <code className="hidden md:block shrink-0 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-[11px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          POST /api/chat
        </code>
      </div>
      <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {exchanges.length > 0 && (
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-4 py-2 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400 sm:px-6 xl:hidden">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5">
                <span>
                  <span className="font-mono text-zinc-800 dark:text-zinc-200">
                    {exchanges.length}
                  </span>{" "}
                  requests
                </span>
                <span>
                  avg hit{" "}
                  <span className="font-mono text-zinc-800 dark:text-zinc-200">
                    {sessionHitRate.toFixed(1)}%
                  </span>
                </span>
                <span>
                  spent{" "}
                  <span className="font-mono text-zinc-800 dark:text-zinc-200">
                    {formatCost(totals.cost)}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={clearChat}
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <TrashIcon className="h-3 w-3" />
                Clear
              </button>
            </div>
          )}

          <div
            ref={scrollRef}
            aria-live="polite"
            className="min-h-0 flex-1 overflow-y-auto bg-white px-4 py-5 dark:bg-zinc-950 sm:px-6"
          >
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-5">
              {!hasMessages ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-emerald-600 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-emerald-400 dark:ring-zinc-800">
                    <BotIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      Ask the ShopEasy support agent
                    </p>
                    <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                      Each request sends the same 80-line policy prompt first. Later requests may reuse the cached prefix.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {exchanges.map((exchange) => (
                    <ExchangeItem key={exchange.id} exchange={exchange} />
                  ))}
                  {loading && pendingQuestion && (
                    <PendingExchange question={pendingQuestion} />
                  )}
                </>
              )}
            </div>
          </div>

          <div className="shrink-0 border-t border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-2.5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    <span className="font-medium">Request failed: </span>
                    {error}
                  </span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <label htmlFor="question" className="sr-only">
                  Question
                </label>
                <input
                  id="question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  maxLength={2000} placeholder="Ask about shipping or returns…"
                  autoComplete="off"
                  enterKeyHint="send"
                  className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-400 dark:focus:ring-emerald-400/20"
                />
                <button
                  type="submit"
                  disabled={loading || !question.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:outline-emerald-400"
                >
                  {loading ? (
                    <span
                      aria-hidden
                      className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
                    />
                  ) : (
                    <SendIcon className="h-3.5 w-3.5" />
                  )}
                  {loading ? "Sending…" : "Send"}
                </button>
              </form>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <span className="shrink-0 pr-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Examples
                </span>
                {EXAMPLE_QUESTIONS.map((example) => (
                  <button
                    key={example}
                    type="button"
                    disabled={loading}
                    onClick={() => void ask(example)}
                    className="shrink-0 whitespace-nowrap rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-600 transition-colors hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300 dark:hover:border-emerald-700 dark:hover:text-emerald-300"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <aside className="hidden w-80 shrink-0 flex-col border-l border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 xl:flex">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Inspector
            </h2>
            {exchanges.length > 0 && (
              <button
                type="button"
                onClick={clearChat}
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <TrashIcon className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
            <section>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Session
              </h3>
              <dl className="mt-2 grid grid-cols-2 gap-2">
                <InspectorStat
                  label="Requests"
                  value={String(exchanges.length)}
                />
                <InspectorStat
                  label="Avg hit rate"
                  value={`${sessionHitRate.toFixed(1)}%`}
                  accent={totals.hit > 0}
                />
                <InspectorStat
                  label="Cache hits"
                  value={formatNumber(totals.hit)}
                />
                <InspectorStat
                  label="Cache misses"
                  value={formatNumber(totals.miss)}
                />
                <InspectorStat
                  label="Output tokens"
                  value={formatNumber(totals.output)}
                />
                <InspectorStat
                  label="Total spend"
                  value={formatCost(totals.cost)}
                />
              </dl>
            </section>

            <section>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Latest request
              </h3>
              {latest && latestUsage ? (
                <div className="mt-2 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      Input cache
                    </span>
                    <span className="font-mono text-zinc-500 dark:text-zinc-400">
                      {latestRate.toFixed(1)}% hit
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-400/30 dark:bg-amber-400/20">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-[width] duration-500"
                      style={{ width: `${latestShare}%` }}
                    />
                  </div>
                  <div className="mt-2.5 space-y-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Cache hit
                      </span>
                      <span className="font-mono text-zinc-700 dark:text-zinc-300">
                        {formatNumber(latestUsage.hit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        Cache miss
                      </span>
                      <span className="font-mono text-zinc-700 dark:text-zinc-300">
                        {formatNumber(latestUsage.miss)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Output tokens</span>
                      <span className="font-mono text-zinc-700 dark:text-zinc-300">
                        {formatNumber(latestUsage.output)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-zinc-200/70 pt-1.5 dark:border-zinc-800">
                      <span>Cost</span>
                      <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                        {formatCost(latest.response.costUsd)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-2 rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-center text-[11px] leading-4 text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
                  Send a question to inspect its token breakdown.
                </p>
              )}
            </section>

            <section className="rounded-lg bg-zinc-50 p-3 text-[11px] leading-4 text-zinc-500 dark:bg-zinc-950/60 dark:text-zinc-400">
              <p className="font-medium text-zinc-700 dark:text-zinc-300">
                How caching works
              </p>
              <p className="mt-1">
                DeepSeek matches cached tokens from the start of the prompt. The
                policy prompt is identical on every request, so repeated traffic
                can reuse a stored prefix.
              </p>
            </section>
          </div>
        </aside>
      </div>
    </>
  );
}
