# Prompt caching API

Use Node 22.13+ (built-in SQLite required) and run these commands from backend.

```sh
npm ci
cp -n .env.example .env
openssl rand -hex 32
```

Save the generated value as APP_TOKEN in .env. Set DEEPSEEK_API_KEY separately.
Run `npm run dev`. Enter only APP_TOKEN in the playground. The browser keeps it
in memory until reload. Use HTTPS outside localhost.

For curl, export APP_TOKEN in your terminal first. Both examples incur charges.

```sh
curl http://localhost:3000/api/chat -H "Authorization: Bearer $APP_TOKEN" \
  -H 'Content-Type: application/json' -d '{"question":"How fast do orders ship in region 3?"}'
curl http://localhost:3000/api/eval -H "Authorization: Bearer $APP_TOKEN" \
  -H 'Content-Type: application/json' -d '{"rounds":1}'
```

## Interpreting results

Each round compares six unique prefixes with six requests sharing one prefix.
One round costs up to 12 calls. Four rounds cost up to 48 calls, alternate
strategy order and use fresh IDs. Calls are spaced three seconds apart.
Q1 and Q2 are cold-start and warm-up observations. Q3–6 include every later
request, even misses. Inspect individual hits to verify actual reuse.
P50 and P95 use nearest ranks and exclude the pauses. Hit rate is weighted
by input tokens. All costs use fixed off-peak estimates. Peak rates are double.
Caching discounts reused input tokens and does not reduce the token count.

## Scenarios and cancellation

POST /api/eval accepts an optional scenario and a fresh UUID as runId.
Choose standard (80 policies), short (5 relevant policies), long (400 extra
records), conversation (fixed previous turns), or documents (simulated
retrieval of five excerpts). Both strategies use matching questions and
history. Every scenario varies the suffix and tests unique vs shared prefixes.
Conversation hits can include prior turns. Document retrieval is a fixture
and does not measure a search service.

The UI sends an authenticated POST /api/eval/cancel with the same runId when
you cancel or leave the panel. API clients should supply a new runId per run.
Already dispatched calls may be billed. A cancelled benchmark returns no report.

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

Run `npm test` and `npm run typecheck` for offline checks.
