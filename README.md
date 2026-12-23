# pi-m365-copilot

Pi extension that runs the unmodified [cramt/m365-copilot-proxy](https://github.com/cramt/m365-copilot-proxy) (vendored as a pinned git submodule, not on npm) and registers it as an `openai-completions` provider. Auth, tokens, streaming and tool-call emulation all stay in the proxy.

## Install (from a checkout)

On Windows, `make install`, `make run` and `make clean` work from `cmd`; `make test`, `make lint` and `make stop` need Git Bash or WSL (they use `mktemp`, `pgrep`, `pkill`).

Needs Node 24+ and pnpm 10+, and a work/school Entra account with M365 Copilot.

```bash
git clone --recurse-submodules https://github.com/tbrandenburg/pi-m365-copilot
cd pi-m365-copilot && npm run setup      # builds the pinned upstream proxy
pi install "$PWD"                        # or: pi -e ./index.ts
```

Then `/model` -> M365 Copilot -> GPT-5.5 Think Deeper. The first request opens a browser for the Entra sign-in; later requests reuse the proxy's token cache.

## Behaviour

- The proxy starts on a free loopback port when an `m365` model is selected or first used (not at Pi launch).
- A random per-process `M365_PROXY_KEY` is used; `M365_ENABLE_INTERACTIVE_APPROVAL=1` is set unless you already set it. `M365_NO_INTERACTIVE=1` vetoes the browser.
- The sign-in browser is passed to the proxy as `CHROMIUM_PATH`: your own valid `CHROMIUM_PATH`, else Edge/Chrome, else the newest installed Playwright Chromium. If none is found, the proxy's default applies.
- Only the child this extension spawned is stopped, on Pi exit.
- Env: `M365_PROXY_BIN` (path to another `m365-proxy.mjs`, default: the vendored build), `M365_PROXY_PORT` (default: random free port).

## Updating upstream

`cd vendor/m365-copilot-proxy && git fetch && git checkout <tag-or-sha>`, `npm run setup`, commit the new submodule pointer.

## Verification status

Verified against the real proxy and a real Pi: provider listing, lazy start (nothing runs at `--list-models`), readiness, forwarding the proxy's own auth error, no orphan process after exit. Not verified (needs an M365 account): Entra login, token reuse on resume, real chat/tool calls.
