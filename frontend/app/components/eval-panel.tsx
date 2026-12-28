"use client";

import { useEffect, useRef, useState } from "react";
import {
  formatCost,
  formatNumber,
  postJson,
  type EvalResponse,
  type EvalRow,
} from "../lib/api";
import { AlertIcon, ClockIcon, CoinsIcon, GaugeIcon, PlayIcon } from "./icons";

interface RowConfig {
  key: keyof EvalRow;
  label: string;
  format: (value: number) => string;
  better?: "higher" | "lower";
}

const ROWS: RowConfig[] = [
  { key: "input tokens", label: "Input tokens", format: formatNumber },
  {
    key: "cache hit",
    label: "Cache hit tokens",
    format: formatNumber,
    better: "higher",
  },
  {
    key: "cache miss",
    label: "Cache miss tokens",
    format: formatNumber,
    better: "lower",
  },
  {
    key: "hit rate %",
    label: "Hit rate",
    format: (value) => `${value.toFixed(1)}%`,
    better: "higher",
  },
  { key: "output tokens", label: "Output tokens", format: formatNumber },
  {
    key: "cost USD",
    label: "Cost (USD)",
    format: formatCost,
    better: "lower",
  },
  {
    key: "input USD", label: "Input cost", format: formatCost, better: "lower",
  },
  {
    key: "output USD", label: "Output cost", format: formatCost, better: "lower",
  },
  {
    key: "p50 ms", label: "Median latency", format: value => value + " ms", better: "lower",
  },
  {
    key: "p95 ms", label: "P95 latency", format: value => value + " ms", better: "lower",
  },
  {
    key: "avg ms",
    label: "Avg latency",
    format: (value) => `${Math.round(value).toLocaleString("en-US")} ms`,
    better: "lower",
  },
];

function describeChange(row: RowConfig, baseline: number, cached: number) {
  if (!row.better || baseline === cached) return null;
  const improved =
    row.better === "higher" ? cached > baseline : cached < baseline;
  const delta = Math.abs(cached - baseline);

  let text: string;
  if (row.key === "hit rate %") {
    text = `${improved ? "+" : "−"}${delta.toFixed(1)} pts`;
  } else if (row.key === "cache hit") {
    text = `${improved ? "+" : "−"}${formatNumber(delta)}`;
  } else if (row.key === "avg ms") {
    text = `${improved ? "−" : "+"}${Math.round(delta).toLocaleString("en-US")} ms`;
  } else if (baseline === 0) {
    text = `${improved ? "+" : "−"}${formatNumber(delta)}`;
  } else {
    text = `${improved ? "−" : "+"}${((delta / baseline) * 100).toFixed(1)}%`;
  }

  return { improved, text };
}

function KpiCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "neutral" | "emerald";
}) {
  const emerald = tone === "emerald";
  return (
    <div
      className={`rounded-xl border p-4 ${
        emerald
          ? "border-emerald-200/80 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/25"
          : "border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900/70"
      }`}
    >
      <p
        className={`text-[11px] font-medium uppercase tracking-wider ${
          emerald
            ? "text-emerald-700 dark:text-emerald-300"
            : "text-zinc-500 dark:text-zinc-400"
        }`}
      >
        {label}
      </p>
      <p
        className={`mt-1.5 text-2xl font-semibold tracking-tight ${
          emerald
            ? "text-emerald-900 dark:text-emerald-100"
            : "text-zinc-900 dark:text-zinc-100"
        }`}
      >
        {value}
      </p>
      <p
        className={`mt-1 text-[11px] ${
          emerald
            ? "text-emerald-700/75 dark:text-emerald-300/75"
            : "text-zinc-500 dark:text-zinc-400"
        }`}
      >
        {hint}
      </p>
    </div>
  );
}

function BarRow({
  label,
  value,
  width,
  barClass,
}: {
  label: string;
  value: string;
  width: number;
  barClass: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-16 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
        {label}
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800">
        <div
          className={`h-full rounded-full transition-[width] duration-700 ${barClass}`}
          style={{ width: `${width}%` }}
        />
      </div>
      <span className="w-24 shrink-0 text-right font-mono text-xs font-medium text-zinc-800 tabular-nums dark:text-zinc-200">
        {value}
      </span>
    </div>
  );
}

function ComparisonBar({
  label,
  baseline,
  cached,
  format,
}: {
  label: string;
  baseline: number;
  cached: number;
  format: (value: number) => string;
}) {
  const max = Math.max(baseline, cached);
  const baselineWidth = max === 0 ? 0 : (baseline / max) * 100;
  const cachedWidth = max === 0 ? 0 : (cached / max) * 100;

  return (
    <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          {label}
        </p>
        <span className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
          Lower is better
        </span>
      </div>
      <div className="mt-3 flex flex-col gap-2.5">
        <BarRow
          label="No cache"
          value={format(baseline)}
          width={baselineWidth}
          barClass="bg-rose-400 dark:bg-rose-500/70"
        />
        <BarRow
          label="Cached"
          value={format(cached)}
          width={cachedWidth}
          barClass="bg-emerald-500"
        />
      </div>
    </div>
  );
}

export function EvalPanel() {
  const [loading, setLoading] = useState(false);
  const [scenario, setScenario] = useState("standard");
  const active = useRef<{ controller: AbortController; runId: string } | null>(null);
  const [rounds, setRounds] = useState(1);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EvalResponse | null>(null);
  const timerRef = useRef<number | null>(null);

  function cancel() {
    const run = active.current;
    if (!run) return;
    run.controller.abort();
    void postJson("/api/eval/cancel", { runId: run.runId })
      .catch(() => setError("Could not confirm cancellation. Check the server before retrying."));
  }

  useEffect(() => {
    return () => {
      cancel();
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  async function runEval() {
    if (loading) return;

    const controller = new AbortController();
    const runId = crypto.randomUUID();
    active.current = { controller, runId };
    setLoading(true);
    setError(null);
    setResult(null);
    setElapsedSeconds(0);

    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);

    try {
      const data = await postJson<EvalResponse>("/api/eval", { rounds, scenario, runId }, controller.signal);
      setResult(data);
    } catch (err) {
      setError(controller.signal.aborted
        ? "Cancellation requested. Calls already sent may still be billed."
        : err instanceof Error ? err.message : "Request failed");
    } finally {
      active.current = null;
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setLoading(false);
    }
  }

  const progress = Math.min(95, Math.round((elapsedSeconds / (40 * rounds)) * 100));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-4">
      <label className="text-sm">
        Scenario
        <select className="ml-2 rounded border border-zinc-300 bg-white p-2 dark:bg-zinc-900"
          disabled={loading} value={scenario} onChange={e => { setScenario(e.target.value); setResult(null); }}>
          <option value="standard">Standard · 80 policies</option>
          <option value="short">Short · 5 policies</option>
          <option value="long">Long · 400 extra records</option>
          <option value="conversation">Multi-turn · Fixed history</option>
          <option value="documents">Documents · Simulated retrieval</option>
        </select>
      </label>
      <label className="text-sm">
        Benchmark size
        <select className="ml-2 rounded border border-zinc-300 bg-white p-2 dark:bg-zinc-900"
          disabled={loading} value={rounds} onChange={e => { setRounds(Number(e.target.value)); setResult(null); }}>
          <option value={1}>Quick · 12 paid calls</option>
          <option value={4}>Extended · 48 paid calls</option>
        </select>
      </label>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/70 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <ClockIcon className="h-3.5 w-3.5" />
            About {40 * rounds} seconds
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CoinsIcon className="h-3.5 w-3.5" />
            {12 * rounds} paid API calls
          </span>
          <span className="inline-flex items-center gap-1.5">
            <GaugeIcon className="h-3.5 w-3.5" />{rounds * 2} runs × 6 questions
          </span>
        </div>
        <div className="flex items-center gap-3">
          <p className="hidden text-[11px] text-zinc-400 dark:text-zinc-500 md:block">
            Paid benchmark
          </p>
          <button
            type="button"
            onClick={loading ? cancel : () => void runEval()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:outline-emerald-400"
          >
            {loading ? (
              <span
                aria-hidden
                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
            ) : (
              <PlayIcon className="h-3 w-3" />
            )}
            {loading ? "Cancel benchmark" : result ? "Run again" : "Run benchmark"}
          </button>
        </div>
      </div>

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200/70 bg-white p-4 dark:border-emerald-900/40 dark:bg-zinc-900/70"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span
              aria-hidden
              className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent dark:border-emerald-400 dark:border-t-transparent"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Comparing prefix strategies…{" "}
                <span className="font-mono text-zinc-500 dark:text-zinc-400">
                  {elapsedSeconds}s
                </span>
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Comparing unique and shared prefixes. Progress is estimated.
              </p>
            </div>
            <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
              {progress}%
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950">
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <span className="font-medium">Benchmark failed: </span>
            {error}
          </span>
        </div>
      )}

      {!result && !loading && !error && (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-rose-100 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                A
              </span>
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Run A · Cache busted
              </h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              A new ID is placed at the start of the system prompt before every
              question, to discourage prefix reuse.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-100 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                B
              </span>
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Run B · Shared prefix
              </h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              One ID is generated for the round and kept identical on every
              question, so all six calls share the same prefix. Cache hits are not guaranteed.
            </p>
          </div>
        </div>
      )}

      {result && (
        <div className="animate-fade-up flex flex-col gap-4">
          <section className="rounded-xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="font-semibold">Shared prefix · Token hit rate</h2>
            <div className="my-3 grid gap-2 sm:grid-cols-3">
              {([["Cold start · Q1", result.cold], ["Warm-up · Q2", result.warmup],
                ["Later · Q3–6", result.later]] as const).map(([label, row]) => (
                <div className="rounded-lg bg-zinc-100 p-3 dark:bg-zinc-800" key={label}>
                  {label}
                  <strong className="block text-lg">{row["hit rate %"]}%</strong>
                  {row["avg ms"]} ms average
                </div>
              ))}
            </div>
            <p className="text-xs">Stages reflect request order in each round. All misses count. P95 is sensitive to small samples.</p>
            <details className="mt-3 overflow-x-auto">
              <summary className="cursor-pointer">Inspect {result.samples.length} requests</summary>
              <table className="mt-2 w-full text-right text-xs tabular-nums">
                <thead><tr>{["Round", "Prefix", "Question", "Hit", "Miss", "Output", "ms"].map(h => <th className="p-2" key={h}>{h}</th>)}</tr></thead>
                <tbody>{result.samples.map(r => (
                  <tr className="border-t border-zinc-200 dark:border-zinc-700" key={[r.round,r.strategy,r.question].join("-")}>
                    <td className="p-2">{r.round}</td><td>{r.strategy === "cached" ? "Shared" : "Unique"}</td>
                    <td>{r.question}</td><td>{r.hit}</td><td>{r.miss}</td><td>{r.output}</td><td>{r.ms}</td>
                  </tr>
                ))}</tbody>
              </table>
            </details>
          </section>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Full-price tokens saved"
              value={result.saved.fullPriceTokens}
              hint="Cache misses avoided vs. baseline"
              tone="emerald"
            />
            <KpiCard
              label="Total cost saved"
              value={result.saved.totalCost}
              hint="Includes input and output tokens"
              tone="emerald"
            />
            <KpiCard
              label="Cached hit rate"
              value={`${result.cached["hit rate %"].toFixed(1)}%`}
              hint={`${formatNumber(result.cached["cache hit"])} cache-hit tokens`}
            />
            <KpiCard
              label="Cached run cost"
              value={formatCost(result.cached["cost USD"])}
              hint={`Baseline ${formatCost(result.noCache["cost USD"])}`}
            />
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <ComparisonBar
              label="Cache miss tokens"
              baseline={result.noCache["cache miss"]}
              cached={result.cached["cache miss"]}
              format={formatNumber}
            />
            <ComparisonBar
              label="Total cost"
              baseline={result.noCache["cost USD"]}
              cached={result.cached["cost USD"]}
              format={formatCost}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Detailed metrics
              </h2>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                Cached vs. uncached baseline
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Metric
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 text-right font-semibold"
                    >
                      No cache
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 text-right font-semibold"
                    >
                      Cached
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 text-right font-semibold"
                    >
                      Change
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {ROWS.map((row) => {
                    const baseline = result.noCache[row.key];
                    const cached = result.cached[row.key];
                    const change = describeChange(row, baseline, cached);
                    return (
                      <tr key={row.key}>
                        <th
                          scope="row"
                          className="px-4 py-3 font-medium text-zinc-600 dark:text-zinc-300"
                        >
                          {row.label}
                        </th>
                        <td className="px-4 py-3 text-right font-mono text-zinc-600 tabular-nums dark:text-zinc-400">
                          {row.format(baseline)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-medium tabular-nums ${
                            change === null
                              ? "text-zinc-900 dark:text-zinc-100"
                              : change.improved
                                ? "text-emerald-700 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {row.format(cached)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {change ? (
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${
                                change.improved
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                              }`}
                            >
                              {change.text}
                            </span>
                          ) : (
                            <span className="text-zinc-400 dark:text-zinc-600">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
