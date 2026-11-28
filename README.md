# PROOFRAIL

**Evidence-driven AI software engineering.** PROOFRAIL is a local-first mission control workspace for planning software changes, tracking execution, recording evidence, and separating declared progress from verified outcomes.

> Progress is not proof.

## MVP capabilities

- **Mission management:** create missions with an intended outcome, an optional GitHub repository URL, a four-step acceptance checklist, and an explicit lifecycle status.
- **Mission workspace:** update status, track checklist completion, and attach evidence to a specific mission.
- **Evidence ledger:** record test output, code reviews, security checks, code changes, and manual notes. Each record is `recorded`, `verified`, or `blocked`.
- **Quality gates:** deterministic workspace checks. They never pretend to execute repository tests or security scans.
- **Data portability:** export the workspace as JSON and preserve it in browser local storage.
- **Responsive interface:** desktop and mobile layouts, keyboard-operable native controls, visible focus states, and reduced-motion support.

## Quick start

Requirements: Node.js 20+ and npm. The application has no runtime or build dependencies.

```bash
npm run dev
```

Open the local URL printed by Node.js. To create a production bundle:

```bash
npm run build
npm run preview
```

Run the core logic tests:

```bash
npm test
```

## Product boundaries

This is an MVP, not an autonomous coding agent. The current version does not authenticate with GitHub, read private repositories, create branches or pull requests, execute shell commands, run a target repository's test suite, scan dependencies, or deploy code. A repository URL is contextual metadata only. Quality gates evaluate the local Proofrail workspace; evidence marked `verified` means a human explicitly reviewed the record.

All workspace data is stored in the current browser profile. Use **Export workspace data** regularly. Clearing browser storage or switching browsers/devices does not sync or restore data. There is no server-side backup or multi-user collaboration in this version.

## Security notes

- User-provided text is escaped before being rendered into HTML.
- Workspace data is schema-checked and normalized before it is loaded.
- No GitHub token, API key, or credential is requested or stored.
- External repository links open in a new tab with `rel="noreferrer"`.
- The development server only serves files below its configured root and only accepts GET and HEAD requests.

## Architecture

```text
index.html
  └── src/app.js       UI, browser events, local persistence
      └── src/core.js  domain rules, validation, quality-gate evaluation

tests/core.test.js     Node.js built-in test runner
server.js              Minimal static development server
scripts/build.js       Static production bundle
```

The implementation intentionally uses browser APIs and a small Node.js toolchain. There is no application server or database in this MVP.

## Roadmap

1. GitHub App authorization with least-privilege repository permissions.
2. Read-only repository intelligence and explicit user-approved branch/PR actions.
3. Isolated execution workers with command allowlists and resource limits.
4. Signed, append-only evidence records tied to commits and CI run identifiers.
5. Human approval gates for sensitive operations and auditable deployment workflows.

## License

MIT. See [LICENSE](LICENSE).
