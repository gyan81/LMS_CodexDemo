# Repository guidance

Follow the [repository rules](rules.md) when working in this project.

## Code quality

Before completing a code-changing turn, review the changed code for missing error handling, unnecessary complexity, and avoidable performance costs. Make scoped fixes where there is a concrete benefit and rerun the checks after each fix.

Run `python hooks/quality.py` from the repository root before completing code changes if the lifecycle hooks are unavailable, untrusted, or have no baseline for the turn. Report failures and unavailable checks. [Quality workflow](hooks/README.md)
