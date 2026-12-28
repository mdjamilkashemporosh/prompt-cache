# Security policy

## Supported code

The current `main` branch is the target for security fixes. Include the affected commit in your report so maintainers can identify the relevant code.

## Reporting a vulnerability

Use [GitHub private vulnerability reporting](https://github.com/mdjamilkashemporosh/prompt-cache/security/advisories/new) if available. If the repository does not offer private reporting, use a private contact method listed on the [maintainer’s profile](https://github.com/mdjamilkashemporosh). If neither option is available, open a public issue asking for a private contact channel. Leave out vulnerability details.

Include the affected component and revision, a description of the potential impact, minimal reproduction steps and any suggested fix. Use synthetic data and redact credentials, authorization headers and private prompts. Keep technical details private while maintainers investigate and coordinate a fix.

Use a local instance with mocked provider calls for testing. Avoid accessing other users’ data, disrupting shared services or causing charges on someone else's account.

## Protecting a deployment

- Keep `DEEPSEEK_API_KEY` on the backend. Use a separate random `APP_TOKEN` and share it only with trusted operators. Anyone holding it can initiate paid requests.
- Use HTTPS outside localhost. Restrict access to the backend and set `BACKEND_URL` only to a trusted destination because the proxy forwards authorization headers.
- Keep environment files and SQLite data outside public directories. Give workers on one host the same persistent quota database. Independent databases enforce independent limits.
- Configure provider-side spending controls where available. The application counts calls, and the price of a call depends on token usage.
- Treat prompts as data sent to an external provider. Use synthetic or approved content.

If a credential is exposed, revoke or rotate it promptly, update the backend configuration and restart affected workers. Review provider usage for unexpected charges. Removing the credential from a commit alone leaves the exposed value usable.
