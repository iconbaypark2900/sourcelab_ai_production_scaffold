# Security policy

SourceLab runs on your own machine. **Its API has no login.** It listens on
127.0.0.1 only; anyone who can reach it can read and change the source registry.
Set `SOURCELAB_API_HOST` to open it, and only behind something that checks who asks.

## Reporting a vulnerability

Please do not open a public issue for a security problem. If this repository's
**Security** tab offers "Report a vulnerability", use that: it keeps the report
private until there is a fix. If it does not, open an issue that asks for a
private channel and says nothing about the problem itself.

What helps: the version or commit, what an attacker would gain, and the
smallest reproduction you can manage.

This is a maintained project, not a funded programme with a service level. It
will tell you honestly where a report stands.

## What counts

**In scope**

- Reading or writing a file outside the project folder through the API or a source
  pack.
- Code execution through a source file, a PDF, or an arXiv, NVD or PubMed response.
- A vulnerable dependency that this project's own code makes reachable.

**Out of scope**

- A lesson that is wrong, or a false claim marked as supported. The second is a known
  limit, described in the README. A public issue is the right place for either.
- A deployment that opened the API to a network on purpose.

## How the project guards itself

Static security rules run on every change, and the dependencies of both parts are
audited every week. The full list is in [docs/STANDARDS.md](docs/STANDARDS.md).
