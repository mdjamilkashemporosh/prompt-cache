import { EvalPanel } from "../components/eval-panel";

export default function BenchmarkPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold tracking-tight">
            Benchmark
          </h1>
          <p className="hidden truncate text-xs text-zinc-500 dark:text-zinc-400 sm:block">
            Compare identical questions with and without prompt caching.
          </p>
        </div>
        <code className="shrink-0 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-[11px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          POST /api/eval
        </code>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-zinc-100 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
          <EvalPanel />
        </div>
      </div>
    </div>
  );
}
