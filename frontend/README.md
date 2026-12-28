# Prompt Cache frontend

Use the Next.js playground to see which input tokens DeepSeek reused. The benchmark dashboard compares the same questions under two prompt strategies and shows how reuse affects estimated cost and response time.

[Project overview](../README.md) · [Backend setup](../backend/README.md) · [Architecture](../README.md#architecture)

## Run locally

Start the [Express API](../backend/README.md#run-locally) first. With Node.js 22.13+ and npm installed, open a second terminal at the repository root.

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:3001](http://localhost:3001). Select **Settings → App token**, paste the value of `APP_TOKEN` from `backend/.env`, and select **Done**. Changes apply immediately. Reloading the page clears the token.

Keep `DEEPSEEK_API_KEY` on the backend. Live chat and benchmark requests incur provider charges.

## Explore the dashboard

### Playground

Ask “How fast do orders ship in region 3?” and then “What is the return window in region 10?” Both requests start with the same policy text. Compare **hit** and **miss** counts to see whether DeepSeek reused any input. Each question is sent independently, even though the page shows earlier exchanges.

To compare one request with a fresh prefix, turn on **Bypass cache** in the Playground top bar and repeat your question. The **Unique prefix** badge shows the percentage of input tokens that missed the cache. Compare it with the previous response and check the estimated cost. A fresh prefix can increase the cost without guaranteeing zero hits.

The switch turns off after a successful reply. If the request fails, it stays on for your retry.

### Benchmark

1. Open [Benchmark](http://localhost:3001/benchmark) and select a [scenario](../backend/README.md#scenarios-and-cancellation).
2. Choose **Quick** for up to 12 paid calls or **Extended** for up to 48. Extended mode alternates which strategy goes first across four rounds.
3. Select **Run benchmark**. Expand the request table to see when hits began. Compare the token hit rate, estimated input and output costs, median latency and P95 latency.

**Cancel benchmark** stops the run and discards the partial report. Leaving the panel also requests cancellation. Calls already dispatched may be billed.

## API proxy

The browser sends requests to relative paths under `/api/`. [Next.js rewrites](next.config.ts) forward them to `http://localhost:3000` by default. To use another API, set `BACKEND_URL` in `frontend/.env.local` before starting development or building for production.

```dotenv
BACKEND_URL=http://localhost:4000
```

Use a trusted destination because it receives the bearer token. Restart the development server after changing the URL. For extended runs, allow upstream proxies to keep the connection open for the full [benchmark timeout](../backend/README.md#limits).

## Development

Run these commands from `frontend/`.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check the React and TypeScript source |
| `npx --no-install tsc --noEmit` | Check types |
| `npm run build` | Build for production with access to Google Fonts |
| `npm start` | Serve the production build on port 3001 |

The [app shell](app/components/app-shell.tsx) contains Settings and navigation. The [chat panel](app/components/chat-panel.tsx) and [benchmark panel](app/components/eval-panel.tsx) share the [API client](app/lib/api.ts).

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Token required after reload | Re-enter the backend app token in Settings. |
| API unreachable | Check that Express is running and that its port matches `BACKEND_URL`. |
| Benchmark rejected | Check for an active run, a rate limit or insufficient daily capacity for the entire run. |
| No hits on repeated requests | Inspect individual requests. A shared prefix makes reuse possible, but the provider decides when to cache it. |
