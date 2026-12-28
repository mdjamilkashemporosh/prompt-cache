import { ChatPanel } from "./components/chat-panel";

export default function PlaygroundPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold tracking-tight">
            Playground
          </h1>
          <p className="hidden truncate text-xs text-zinc-500 dark:text-zinc-400 sm:block">
            Ask the ShopEasy agent and inspect cache usage per request.
          </p>
        </div>
        <code className="shrink-0 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-[11px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          POST /api/chat
        </code>
      </div>
      <ChatPanel />
    </div>
  );
}
