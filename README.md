# Prompt Cache

Explore how much of a prompt DeepSeek reuses when the question changes. Ask a question in the playground to inspect one response, or run a benchmark to compare the same six questions with unique and shared prompt prefixes.

**Live requests incur DeepSeek charges.** You can run the [offline checks](#development) without a provider key.

## Table of contents

- [Demo and screenshots](#demo-and-screenshots)
- [How caching works](#how-caching-works)
- [Architecture](#architecture)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Benchmarks](#benchmarks)
- [API](#api)
- [Development](#development)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Demo and screenshots

### Screenshots

<img width="1315" height="816" alt="image" src="https://github.com/user-attachments/assets/06b47d4f-3160-4687-a032-06a2ca69a8bb" />
<img width="1301" height="815" alt="image" src="https://github.com/user-attachments/assets/cae8b4fb-8d9e-4576-a9a1-4500c0b93685" />
<img width="1315" height="816" alt="image" src="https://github.com/user-attachments/assets/33e976a9-32e3-484e-b02a-b631afa4e1aa" />
<img width="1315" height="816" alt="image" src="https://github.com/user-attachments/assets/93805257-41fb-4cc3-9146-ab07b2fcf864" />
<img width="1315" height="816" alt="image" src="https://github.com/user-attachments/assets/e8c49823-beda-4c6b-897a-8b41ba70a7ab" />


## How caching works

By default, the playground sends a stable set of store policies at the beginning of each prompt. The question comes last.

```text
Request 1  [ Same store policies ] [ How fast do orders ship in region 3? ]
Request 2  [ Same store policies ] [ What is the return window in region 10? ]
           └─ Reusable prefix ───┘
```

DeepSeek can reuse work for a matching prefix. The model still generates an answer for each request. Cache hits can lower the input cost even when the input token count stays the same. Check the reported hit and miss counts to see whether reuse occurred.

## Architecture

```mermaid
flowchart TD
    UI["Browser · Playground, Benchmark, Settings"] -->|POST| Next["Next.js · port 3001"]
    Next -->|API proxy| API["Express · port 3000"]
    API --> Guard["Token validation and rate limits"]
    Guard --> Chat["Chat · shared or unique prefix"]
    Guard --> Eval["Benchmark · unique and shared prefixes"]
    Guard --> Cancel["Cancel benchmark"]
    Guard --> DB[("SQLite · limits and reservations")]
    Eval --> DB
    Cancel --> DB
    Chat --> LLM["LangChain · ChatDeepSeek"]
    Eval --> LLM
    LLM -->|Count attempts| DB
    LLM -->|Prompt| Provider["DeepSeek · automatic prefix caching"]
    Provider -->|Answer and token usage| LLM
```

The [frontend](frontend/) displays token counts, latency and estimated costs. The [backend](backend/) keeps the provider key, builds prompts and validates usage. SQLite tracks quotas and active reservations. DeepSeek manages the prompt cache.

## Quick start

Install Node.js 22.13 or newer and npm. For live requests, have a DeepSeek API key ready.

### 1. Prepare the backend

```sh
git clone https://github.com/mdjamilkashemporosh/prompt-cache.git
cd prompt-cache/backend
npm ci
cp -n .env.example .env
openssl rand -hex 32
```

In `backend/.env`, set `APP_TOKEN` to the generated value and `DEEPSEEK_API_KEY` to your provider key. Start the API from the same terminal.

```sh
npm run dev
```

### 2. Start the frontend

Open a second terminal at the repository root.

```sh
cd frontend
npm ci
npm run dev
```

### 3. Try the playground

Open [localhost:3001](http://localhost:3001). Go to **Settings → App token**, enter the value of `APP_TOKEN`, and select **Done**. The browser keeps the token in memory until reload. Keep the DeepSeek key on the server.

Ask about shipping in region 3, then ask about returns in region 10. Compare the hit and miss counts on the two responses.

To test one message with a fresh prefix, turn on **Bypass cache** in the Playground top bar and repeat a question. Compare the **Unique prefix** result with the earlier response. The switch turns off after a successful reply. This test can cost more, and DeepSeek may still report some hits.

## Configuration

| Variable | Location | Purpose |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | Backend | Provider credential for live requests |
| `APP_TOKEN` | Backend | Shared bearer token of at least 32 characters |
| `PORT` | Backend | API port, default `3000` |
| `DAILY_CALL_LIMIT` | Backend | Maximum attempted calls per UTC day, default `200` |
| `QUOTA_DB` | Backend | SQLite file, default `quotas.sqlite` in the working directory |
| `BACKEND_URL` | Frontend | Proxy destination, default `http://localhost:3000` |

See the [environment template](backend/.env.example) and [backend limits](backend/README.md#limits) for deployment details.

## Benchmarks

| Mode | Rounds | Maximum paid calls |
| --- | ---: | ---: |
| Quick | 1 | 12 |
| Extended | 4 | 48 |

Each round asks six questions twice. One strategy changes the initial ID for every question. The other reuses one ID throughout the round. Extended mode alternates which strategy runs first.

Choose **Standard**, **Short**, **Long**, **Multi-turn** or **Documents**. Multi-turn uses fixed prior turns. Documents uses simulated retrieval. See [scenario details](backend/README.md#scenarios-and-cancellation).

- **Hit rate** is the share of all input tokens served from cache. A shared prefix does not guarantee a hit.
- **Cold start, warm-up and later requests** group observations by position. Inspect the request table to see when hits began.
- **P50 and P95** measure model call latency without the pauses between requests. Small samples make P95 sensitive to a single slow call.
- **Cost savings** compare input and output costs using [configured off-peak prices](backend/src/config/index.ts). Actual charges may differ.

The API reserves the entire run before starting. Cancelling releases unused capacity. Calls already sent may still be billed.

## API

Send `Authorization: Bearer <APP_TOKEN>` with each request and use JSON bodies.

| Method | Endpoint | Body |
| --- | --- | --- |
| POST | `/api/chat` | `{"question":"Which policy covers region 5?"}` |
| POST | `/api/eval` | `{"rounds":1,"scenario":"standard"}` |
| POST | `/api/eval/cancel` | `{"runId":"<same UUID supplied at start>"}` |

For a single chat request with a unique prefix, add `"bypassCache": true` to the [chat request body](backend/README.md#chat).

To cancel a benchmark from an API client, include a fresh `runId` UUID in the initial evaluation request. See [curl examples](backend/README.md).

## Development

Run these checks from the repository root after installing both projects' dependencies.

```sh
(cd backend && npm test && npm run typecheck)
(cd frontend && npm run lint && npx --no-install tsc --noEmit)
```

For a production build, run `npm run build` in `frontend/`. The build downloads Google Fonts.

## Contributing

Read the [contribution guidelines](CONTRIBUTING.md) and [code of conduct](CODE_OF_CONDUCT.md) before participating.

## Security

Follow the [security policy](SECURITY.md) to report a vulnerability privately.

## License

Released under the [MIT License](LICENSE).
