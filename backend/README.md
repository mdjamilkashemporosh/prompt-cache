# Prompt Cache backend

The Express API builds prompts, sends them to DeepSeek through LangChain and validates token usage before estimating costs. SQLite tracks request limits and reservations. DeepSeek manages the prompt cache.

[Project overview](../README.md) · [Frontend setup](../frontend/README.md) · [Security policy](../SECURITY.md)

## Run locally

Use Node.js 22.13+ for built-in SQLite support. From the repository root, install dependencies and generate a random app token.

```sh
cd backend
npm ci
cp -n .env.example .env
openssl rand -hex 32
```

Edit `backend/.env` using the [environment template](.env.example).

| Variable | Value |
| --- | --- |
| `APP_TOKEN` | Paste the generated token here. The API requires at least 32 characters. |
| `DEEPSEEK_API_KEY` | Server-only provider credential for live calls |
| `PORT` | Express port, default `3000` |
| `DAILY_CALL_LIMIT` | Maximum attempted calls per UTC day, default `200` |
| `QUOTA_DB` | SQLite path, default `quotas.sqlite` in the working directory |

Run `npm run dev` from `backend/` for automatic reloads or `npm start` to run without watching files. In the [frontend](../frontend/README.md), enter only `APP_TOKEN` under **Settings → App token**.

## API examples

All endpoints require a bearer token. Export `APP_TOKEN` in the shell running curl. The server reads its own environment file separately. Use HTTPS outside localhost.

### Chat

Each successful request makes one paid model call. Send a nonblank question of up to 2,000 characters.

```sh
curl http://localhost:3000/api/chat \
  -H "Authorization: Bearer $APP_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"question":"How fast do orders ship in region 3?"}'
```

The response contains `answer`, `usage.hit`, `usage.miss`, `usage.output` and `costUsd`. The API rejects missing or inconsistent usage data.

By default, chat requests share a stable system prompt. To test a fresh prefix for one call, send this JSON body to the same endpoint.

```json
{"question":"How fast do orders ship in region 3?","bypassCache":true}
```

With `bypassCache` enabled, the server prepends a new UUID to the system prompt. This may increase input cost. Check `usage.hit` and `usage.miss` for actual reuse. Omit the field or send `false` for the shared prefix. Non-boolean values return HTTP 400.

### Start a benchmark

This example makes up to **12 paid calls**. Set `rounds` to `4` for up to **48**. Save the printed ID if you want to cancel from another terminal.

```sh
RUN_ID=$(node -p 'crypto.randomUUID()')
echo "$RUN_ID"
curl http://localhost:3000/api/eval \
  -H "Authorization: Bearer $APP_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"runId\":\"$RUN_ID\",\"rounds\":1,\"scenario\":\"standard\"}"
```

The request stays open until completion. Compare `noCache` and `cached` for totals, `saved` for relative savings, and `samples` for individual observations.

## Scenarios and cancellation

| Scenario | Prompt content |
| --- | --- |
| `standard` | 80 store policies, the default |
| `short` | Five relevant policies |
| `long` | Standard policies plus 400 warehouse records |
| `conversation` | Fixed previous turns shared by both strategies |
| `documents` | Five simulated retrieved excerpts without a live search service |

To cancel, set `RUN_ID` in a second terminal to the UUID printed above and export the same `APP_TOKEN`.

```sh
curl -i http://localhost:3000/api/eval/cancel \
  -H "Authorization: Bearer $APP_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"runId\":\"$RUN_ID\"}"
```

Cancellation returns HTTP 204 for a valid ID, including an already finished run. Cancelled runs return no partial report. Calls already dispatched may still be billed.

## Interpreting results

Each round compares six unique prefixes with six requests sharing one prefix.
One round costs up to 12 calls. Four rounds cost up to 48 calls, alternate
strategy order and use fresh IDs. Calls are spaced three seconds apart.
Q1 and Q2 are cold-start and warm-up observations. Q3–6 include every later
request, even misses. Inspect individual hits to verify actual reuse.
P50 and P95 use nearest ranks and exclude the pauses. Hit rate is weighted
by input tokens. All costs use fixed off-peak estimates. Peak rates are double.
Caching discounts reused input tokens and does not reduce the token count.

## Limits

One benchmark at a time, four starts per rolling hour, 20 chat requests per
rolling minute. Invalid authenticated submissions can consume quota.
Each model call has a 20-second timeout and no automatic retries. Benchmarks
have 110 seconds per round in aggregate. Disconnecting stops further calls.
DAILY_CALL_LIMIT defaults to 200 attempts across both routes per UTC day.
The API reserves all 12 or 48 calls before starting a benchmark. An insufficient
balance rejects the run before any model calls. Chat can use unreserved capacity.
Each attempted call counts toward the UTC day of dispatch. Cancellation and
failure release unused capacity. After a crash the reservation expires five
seconds after the original deadline.

SQLite stores rolling request counts, daily usage and the active reservation.
Set QUOTA_DB to the same absolute path on persistent local storage for every
worker on one host. The default is quotas.sqlite in the working directory.
Use the same DAILY_CALL_LIMIT in every worker. Separate hosts with independent
files have independent limits. Use a centralized transactional database for
multi-host deployment. Configure a provider spending cap separately.

## Troubleshooting

| Status | What to check |
| --- | --- |
| 400 | Validate the JSON body, question length, scenario, UUID and round count. |
| 401 | Check the bearer token against the backend `APP_TOKEN`. |
| 429 | Check active runs, rolling rate limits and the remaining daily quota. |
| 503 | Configure an app token of at least 32 characters and restart the server. |
| 504 | The benchmark exceeded its deadline. Try a shorter run. |

## Development

Run `npm test` and `npm run typecheck` from `backend/`. These checks require no paid calls. The [test suite](test/cache.test.ts) covers usage validation, benchmark comparisons, quota persistence, cancellation and API error handling.

See the [prompt fixtures](src/modules/llm/prompt.ts), [benchmark calculations](src/modules/eval/eval.service.ts), [quota store](src/modules/llm/budget.ts) and [pricing configuration](src/config/index.ts) for implementation details.
