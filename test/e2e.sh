#!/usr/bin/env bash
# E2E against a real Pi, with fake-proxy standing in for m365-proxy. Uses a throwaway agent dir.
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd)
T=$(mktemp -d /tmp/opencode/m365e2e.XXXX 2>/dev/null || mktemp -d)
export PI_CODING_AGENT_DIR=$T/agent FAKE_LOG=$T/fake.log FAKE_TARGET=$T/out.txt
mkdir -p "$PI_CODING_AGENT_DIR"
[ -f ~/.pi/agent/auth.json ] && cp ~/.pi/agent/auth.json ~/.pi/agent/trust.json "$PI_CODING_AGENT_DIR"/ 2>/dev/null
export M365_PROXY_BIN=$ROOT/test/fake-proxy.mjs
PI="pi -e $ROOT/index.ts --provider m365 --model gpt-5.5-think-deeper --no-session"
fail=0; check() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; fail=$((fail+1)); fi; }
cd "$T"

pi -e "$ROOT/index.ts" --list-models 2>&1 | grep -q gpt-5.5-think-deeper; check "list-models shows m365" "[ $? = 0 ]"
check "no proxy started by --list-models" "[ ! -s $FAKE_LOG ]"

OUT=$(timeout 60 $PI -p "say hi" 2>&1); echo "$OUT" | tail -3
check "streamed chat" "echo '$OUT' | grep -q 'HELLO FROM FAKE'"
check "proxy started once, loopback, interactive on" "[ \$(grep -c start $FAKE_LOG) = 1 ] && grep -q '\"host\":\"127.0.0.1\"' $FAKE_LOG && grep -q '\"interactive\":\"1\"' $FAKE_LOG"
check "compat: no developer role, no stream_options, no reasoning_effort" "! grep -q developer $FAKE_LOG && ! grep -q 'stream_options\":{' $FAKE_LOG && ! grep -q 'reasoning_effort\":\"' $FAKE_LOG"
PID=$(grep -o '"start":[0-9]*' $FAKE_LOG | head -1 | cut -d: -f2)
check "no orphan after pi exit" "! kill -0 $PID 2>/dev/null"

: > $FAKE_LOG
OUT=$(timeout 60 $PI -p "WRITEFILE please" --tools write 2>&1); echo "$OUT" | tail -3
check "tool call executed (file written)" "grep -q 'written by tool' $FAKE_TARGET"
check "tool result round trip" "echo '$OUT' | grep -q TOOLDONE"

: > $FAKE_LOG
OUT=$(FAKE_CRASH=1 timeout 60 $PI -p "say hi" 2>&1); echo "$OUT" | tail -3
check "crash gives clear error" "echo '$OUT' | grep -q 'm365-proxy'"
OUT=$(M365_PROXY_BIN=/nonexistent/m365-proxy timeout 60 $PI -p "say hi" 2>&1); echo "$OUT" | tail -3
check "missing binary gives clear error" "echo '$OUT' | grep -q 'M365_PROXY_BIN'"
echo "failures: $fail"; exit $fail
