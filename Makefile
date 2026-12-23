UPSTREAM := vendor/m365-copilot-proxy
PROXY_BIN := $(UPSTREAM)/packages/proxy/bin/m365-proxy.mjs
SHIM := .pi/extensions/m365.ts

.PHONY: install build run test lint stop clean

install: build $(SHIM)  ## fetch + build upstream proxy, add project-local Pi shim

build:  ## build the pinned upstream proxy
	git submodule update --init --depth 1
	cd $(UPSTREAM) && pnpm install --frozen-lockfile && pnpm build

$(SHIM):
	mkdir -p $(dir $@)
	echo 'export { default } from "../../index.ts";' > $@

run: $(SHIM)  ## start pi in this repo with the extension loaded
	pi

# Smoke test against the real proxy; needs no M365 account.
test:  ## real Pi + real proxy: provider listed, lazy start, auth error surfaced, no orphan
	@test -f $(PROXY_BIN) || { echo "run 'make install' first"; exit 1; }
	@T=$$(mktemp -d); export PI_CODING_AGENT_DIR=$$T; \
	pi -e ./index.ts --list-models 2>&1 | grep -q gpt-5.5-think-deeper || { echo "FAIL provider not listed"; exit 1; }; \
	pgrep -fa '[m]365-proxy.mjs' && { echo "FAIL proxy started eagerly"; exit 1; }; \
	OUT=$$(M365_NO_INTERACTIVE=1 timeout 90 pi -e ./index.ts --provider m365 --model gpt-5.5-think-deeper --no-session -p hi 2>&1); \
	echo "$$OUT" | grep -q 'cannot authenticate' || { echo "FAIL proxy did not start/answer: $$OUT"; exit 1; }; \
	sleep 3; pgrep -f '[m]365-proxy.mjs' >/dev/null && { echo "FAIL orphan proxy"; exit 1; }; \
	rm -rf $$T; echo "PASS"

lint:  ## syntax-check the extension by loading it in Pi
	@T=$$(mktemp -d); PI_CODING_AGENT_DIR=$$T pi -e ./index.ts --list-models >/dev/null && echo OK; rm -rf $$T

stop:  ## stop proxies started from this checkout (matches the vendored script path only)
	-pkill -f "$(CURDIR)/$(PROXY_BIN)"

clean:  ## remove build output and the local shim
	rm -rf $(UPSTREAM)/packages/*/.output $(UPSTREAM)/packages/*/dist $(UPSTREAM)/packages/*/*.tsbuildinfo .pi
