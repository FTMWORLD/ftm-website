#!/usr/bin/env bash
# One browser hiccup must never fail the whole run and mail the owner "Run failed" (owner 1 Dec 2026).
# Twice (live-recovery 12 Dec, figures-fit 10 Dec) a test died on the GitHub runner with "Execution context
# was destroyed" 40 minutes into the job, on commits that had nothing to do with it and passed locally: the
# runner tearing the page down under load, not a fault in the page. This repeats a test ONCE, and only when
# the log carries that signature AND no assertion failed, so a real failure is never retried and never hidden.
# Use: bash .github/tests/retry-flake.sh node .github/tests/<test>.js [url]
LOG=$(mktemp); trap 'rm -f "$LOG"' EXIT
if "$@" >"$LOG" 2>&1; then cat "$LOG"; exit 0; fi
cat "$LOG"
grep -qE 'BROKEN|FAIL' "$LOG" && exit 1
grep -qE 'Execution context was destroyed|Target closed|Target page, context or browser has been closed|Protocol error|browser has disconnected' "$LOG" || exit 1
echo "retry-flake: the browser was torn down and nothing failed an assertion - running it once more"
"$@"
