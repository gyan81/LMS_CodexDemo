# Code quality checks

## Run manually

From the repository root, run `python hooks/quality.py`. Expect a `PASS` or `FAIL` for each required check and a nonzero exit on any failure. This command always runs the checks, including when no files have changed.

Use Python 3.10+, Node.js 22.12+, npm, and the installed dependencies in `frontend/` and `backend/`. On Windows, the runner also looks for the bundled Codex Node runtime if the Node on `PATH` is too old. Set up local PostgreSQL and `backend/.env` for the sign-in and document chat integration tests. Use the [backend setup](../backend/README.md) and run the required migrations. The tests use transactions and local fixtures.

## What runs

| Check | Directory | Command or tool |
| --- | --- | --- |
| Frontend lint and JavaScript/JSX parsing | `frontend/` | `npm run lint` |
| Backend and hook JavaScript lint and parsing | Project root | `node hooks/backend-lint.mjs` with the existing ESLint recommended rules and Node globals |
| Python syntax | Project root | Python compilation in memory |
| Formatting and types | Each package | `npm run format:check` and `npm run typecheck` when present. Neither is currently configured. |
| Backend tests | `backend/` | `npm test`, `npm run test:signin`, `npm run test:chat` |
| Production frontend build | `frontend/` | `npm run build -- --outDir <temporary-directory>` |

The project has no separate backend build command. The production build uses a temporary output directory. Fix the first reported error for a failed command, then rerun the manual check. If spawning child processes is restricted, run the command in a terminal permitted to start npm, the test workers, and esbuild.

## Codex lifecycle

- `hooks/quality.py` handles the manual run and change detection. `hooks/backend-lint.mjs` supplies the Node.js lint configuration using the existing frontend dependencies.
- `.codex/hooks.json` registers `UserPromptSubmit` and `Stop` for local Codex. Open the workspace in a new local session. Review and trust the hooks via `/hooks` in the CLI or **Settings → Hooks** in the desktop app. The current session may need reopening to load the registration. [Codex hook documentation](https://learn.chatgpt.com/docs/hooks#review-and-trust-hooks)
- At prompt submission the hook takes a content snapshot. At `Stop` it compares the files with that baseline, including new and deleted files. The snapshot works without Git and skips dependencies, generated output, `.env` files, and reports. Documentation-only and unchanged turns skip the suite. Edits made by another process during the turn can also appear in the comparison.
- A failed first `Stop` check returns exit `2` with the failed command so Codex can continue. If Codex changes the code again, the next stop reruns the suite. An unchanged failed snapshot surfaces the existing failure and avoids a retry loop.
- `AGENTS.md` requires Codex to review changed code for error handling, complexity, and performance. It also requires the manual command if local hook registration or the turn baseline is unavailable.
