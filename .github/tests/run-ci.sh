#!/usr/bin/env bash
# Runs exactly the test commands of .github/workflows/buttons.yml ("Click every client-area button") on this machine,
# so a change that would turn CI red (and send the owner a "Run failed" email) is caught before it is pushed.
# Owner 1 Dec 2026: "I don't want to be receiving that emails." Run: bash .github/tests/run-ci.sh  (JOBS=6 tests at a time)
cd "$(git rev-parse --show-toplevel)" || exit 1
PORT=8765; JOBS=${JOBS:-4}
if ! curl -s -o /dev/null "http://localhost:$PORT/index.html"; then python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 & SRV=$!; sleep 2; fi
LOG=$(mktemp -d)
# Every line of the step that runs a test, not only the ones that start with "node": the 30-account
# stats fuzz begins with its own time zone and seed, and was slipping through (18 December 2026).
awk '/name: Click every client-area button/{f=1;next} f&&/^      - name:/{f=0} f&&/node \.github\/tests\//{sub(/^ +/,"");print}' .github/workflows/buttons.yml > "$LOG/cmds"
one() { local c="$1" name; name=$(basename "$(echo "$c" | tr ' ' '\n' | grep -m1 '\.js$')" .js)
  if [ "$(grep -c "tests/$name\.js" "$LOG/cmds")" -gt 1 ]; then name="$name-$(printf '%s' "$c" | md5sum | cut -c1-4)"; fi
  if timeout 600 bash -c "$c" >"$LOG/$name.log" 2>&1; then echo "ok      $name"; else echo "FAILED  $name"; echo "$name" >> "$LOG/failed"; fi; }
export -f one; export LOG
# Tests that measure milliseconds or seconds fail when several browsers share the CPU (view-speed read
# 935 ms next to three other tests and 532 ms alone, 8 Dec 2026). They run last, one at a time.
TIMED='view-speed|positions-live|perf-promo|perf-idle|head-speed|first-load|connect-wait|live-recovery'
grep -vE "tests/($TIMED)\.js" "$LOG/cmds" > "$LOG/rest"
grep -E  "tests/($TIMED)\.js" "$LOG/cmds" > "$LOG/timed"
xargs -d '\n' -P "$JOBS" -I{} bash -c 'one "$1"' _ {} < "$LOG/rest"
xargs -d '\n' -P 1 -I{} bash -c 'one "$1"' _ {} < "$LOG/timed"
python3 i18n/_tools/check_translations.py 2>&1 | tail -1 | grep -q "^0 strings missing" || { echo "FAILED  translations"; echo translations >> "$LOG/failed"; }
[ -n "$SRV" ] && kill $SRV 2>/dev/null
n=$(wc -l < "$LOG/cmds"); f=0; [ -f "$LOG/failed" ] && f=$(wc -l < "$LOG/failed")
if [ "$f" -gt 0 ]; then for x in $(cat "$LOG/failed"); do echo "--- $x"; tail -6 "$LOG/$x.log" 2>/dev/null; done; fi
echo "$n CI tests, $f failed (logs: $LOG)"; [ "$f" -eq 0 ]
