"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BoltIcon, GaugeIcon, MessageIcon } from "./icons";

const NAV_ITEMS = [
  {
    href: "/",
    shortLabel: "Chat",
    label: "Playground",
    hint: "Ask & inspect cache",
    icon: MessageIcon,
  },
  {
    href: "/benchmark",
    shortLabel: "Benchmark",
    label: "Benchmark",
    hint: "Compare cached vs. uncached",
    icon: GaugeIcon,
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex h-dvh overflow-hidden bg-zinc-100 dark:bg-zinc-950">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 lg:flex">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-zinc-200 px-4 dark:border-zinc-800">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm shadow-emerald-600/30">
            <BoltIcon className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight">Prompt Cache</p>
            <p className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              DeepSeek workspace
            </p>
          </div>
        </div>

        <nav className="flex flex-col gap-1 p-3">
          <p className="px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                  active
                    ? "bg-emerald-50 font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "" : "text-zinc-400 dark:text-zinc-500"
                  }`}
                />
                <span className="min-w-0">
                  <span className="block leading-4">{item.label}</span>
                  <span
                    className={`block truncate text-[11px] leading-4 ${
                      active
                        ? "text-emerald-700/70 dark:text-emerald-300/70"
                        : "text-zinc-400 dark:text-zinc-500"
                    }`}
                  >
                    {item.hint}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-3 border-t border-zinc-200 p-3 dark:border-zinc-800">
          <dl className="space-y-1.5 rounded-lg bg-zinc-50 p-3 text-[11px] dark:bg-zinc-950/60">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-zinc-500 dark:text-zinc-400">Proxy</dt>
              <dd className="font-mono text-zinc-700 dark:text-zinc-300">
                /api/*
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-zinc-500 dark:text-zinc-400">Cache</dt>
              <dd className="font-mono text-zinc-700 dark:text-zinc-300">
                DeepSeek auto
              </dd>
            </div>
          </dl>
          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-4 text-amber-600 dark:text-amber-400">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
            Eval endpoint has no auth; protect it before deploying.
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-900 lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <BoltIcon className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight">
              Prompt Cache
            </span>
          </Link>
          <nav className="ml-auto flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  }`}
                >
                  {item.shortLabel}
                </Link>
              );
            })}
          </nav>
        </header>
        {children}
      </div>
    </div>
  );
}
