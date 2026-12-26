# Contributing

## Set up and check

```bash
cd sourcelab_ai_production
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev,api,ingest,qdrant]"
ruff check .
pytest -q
sourcelab init-local && sourcelab local-demo && sourcelab verify-release --strict

cd apps/web
npm ci
npm run typecheck && npm test && npm run build
```

CI runs the same commands. A pull request is merged only when CI passes.

## Rules

- Follow the published standards listed in [docs/STANDARDS.md](docs/STANDARDS.md).
  They are enforced by the checks above, not by taste.
- Fix a finding; do not silence it. An exception needs its reason beside it.
- A bug fix comes with a test that fails without it.
- A threshold is never lowered to hide a failure.
- A test must pass on a fresh clone. It may not depend on what an earlier run left in
  `artifacts/`, or on a path of your own machine.
- Run the tests one after another. They share the `artifacts/` folder, so they fail at
  random when run in parallel.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):
  `fix: ...`, `feat: ...`, `docs: ...`, `test: ...`, `chore: ...`.

## Security

Do not open a public issue for a vulnerability. See [SECURITY.md](SECURITY.md).
