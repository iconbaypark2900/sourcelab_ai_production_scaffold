# Standards

This project follows published standards, not house rules. Each row names the
standard, where it is published, and the check that enforces it here. Where
nothing enforces a standard yet, the row says so. Sources were last checked on
26 December 2026.

## Python

| Area | Standard | Enforced by |
| --- | --- | --- |
| Layout, imports, names | [PEP 8](https://peps.python.org/pep-0008/), lines up to 100 | ruff `E`, `W`, `I`, `N` in CI |
| Docstrings | [PEP 257](https://peps.python.org/pep-0257/), sections in the [Google style](https://google.github.io/styleguide/pyguide.html#38-comments-and-docstrings) | ruff `D` in CI |
| Comments | [PEP 8, "Comments"](https://peps.python.org/pep-0008/#comments): complete sentences, kept true to the code, saying why | Review. No tool checks this |
| Exceptions | [PEP 8, "Programming Recommendations"](https://peps.python.org/pep-0008/#programming-recommendations); chain with `raise ... from` ([PEP 3134](https://peps.python.org/pep-3134/)) | ruff `E722`, `B904`, `S110` |
| Likely bugs, simpler code | [flake8-bugbear](https://github.com/PyCQA/flake8-bugbear), [pyupgrade](https://github.com/asottile/pyupgrade) and related sets, as published in the [ruff rules](https://docs.astral.sh/ruff/rules/) | ruff `F`, `B`, `UP`, `C4`, `SIM` in CI |
| Type hints | [PEP 484](https://peps.python.org/pep-0484/) | **Not yet.** No type checker runs |

The rules are listed in `sourcelab_ai_production/pyproject.toml`, with the reason for each one that is
switched off. Not enforced yet: a docstring on every public name (1,013 places)
and the line length (493).

## TypeScript

There is no official TypeScript style guide. The official check is the compiler.

| Area | Standard | Enforced by |
| --- | --- | --- |
| Type checking | The compiler's [`strict`](https://www.typescriptlang.org/tsconfig/#strict) family | `npm run typecheck` in CI |
| Lint | [ESLint](https://eslint.org/docs/latest/rules/) and [typescript-eslint](https://typescript-eslint.io/users/configs/) | **Not yet.** No linter is set up for the web app |
| Tests and build | | `npm test` and `npm run build` in CI |

## SQL

| Area | Standard | Enforced by |
| --- | --- | --- |
| Injection | Values travel as bound parameters ([OWASP SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)) | ruff `S608` in CI |
| The one exception | A table name cannot be a bound parameter. The vector store accepts only a plain identifier | A check in `PgVectorStore.__init__` |

## Security

| Area | Standard | Enforced by |
| --- | --- | --- |
| Static security rules | [Bandit](https://bandit.readthedocs.io/)'s checks | ruff `S` in CI |
| Known vulnerable packages | [Python Packaging Advisory Database](https://github.com/pypa/advisory-database) | `pip-audit`, weekly and when a dependency changes |
| Known vulnerable packages | [GitHub Advisory Database](https://github.com/advisories) | `npm audit`, weekly and when a dependency changes |
| File access by the API | [OWASP A01:2025](https://owasp.org/Top10/2025/): a source file must be inside the project | `test_ingest_source_refuses_a_file_outside_the_project` |
| XML from other sites | Parsed with [defusedxml](https://github.com/tiran/defusedxml) | ruff `S314` in CI |
| Risk list | [OWASP Top 10:2025](https://owasp.org/Top10/2025/) | Used as the checklist in review |

## Repository

| Area | Standard | Enforced by |
| --- | --- | --- |
| Commit messages and pull request titles | [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) | Review |
| Workflow permissions | [GitHub's secure use reference](https://docs.github.com/en/actions/reference/security/secure-use): the token can only read, and no action comes from a third party | `permissions:` in every workflow in `.github/workflows` |
| Licence | [SPDX](https://spdx.org/licenses/) identifier in the README, full text in `LICENSE` | Review |
