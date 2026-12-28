# Contributing to Prompt Cache

We welcome bug reports, documentation improvements, new benchmark scenarios and code changes. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Before you start

Search [existing issues](https://github.com/mdjamilkashemporosh/prompt-cache/issues) for related work. For a substantial change, explain the problem and your proposed approach before opening a large pull request.

For bugs, include the affected commit, Node.js version, reproduction steps, expected behavior and actual result. For benchmark issues, include the scenario, round count and anonymized hit and miss totals. Remove credentials and private prompts. Report vulnerabilities through the [security policy](SECURITY.md).

## Local development

Fork the repository, clone your fork and create a branch from an up-to-date main branch. From the repository root, install dependencies separately.

```sh
git switch -c feat/benchmark-scenario
(cd backend && npm ci)
(cd frontend && npm ci)
```

Use Node.js 22.13 or newer. The [quick start](README.md#quick-start) covers live configuration. Automated tests run without paid requests.

## Making changes

- Keep each pull request focused on one problem. Include regression tests for behavior changes.
- For benchmark changes, compare the same questions and history across strategies. Keep zero-hit responses in the results and test both missing usage and genuine zero hits.
- For API changes, update the frontend types, examples and documentation together.
- For interface changes, check keyboard navigation and narrow screens. Include screenshots with sensitive information removed.
- Keep local environment files, credentials, quota databases, Git bundles and build output out of commits.

## Verification

Run the [development checks](README.md#development) for the affected projects. For frontend changes, also run the production build. Describe any checks you could not complete. If you include benchmark results, distinguish mocked data from live provider measurements.

## Commits and pull requests

Use Conventional Commits. Examples include `fix(api): release unused benchmark quota` and `docs: explain cache hit rates`. Mark breaking changes with `!` and describe the migration.

Open a pull request against `main`. Explain what changed, why it matters, how you verified it and whether it affects configuration, API compatibility or paid call counts.

Contributions are made under the project's [MIT License](LICENSE).
