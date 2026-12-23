# pi-m365-copilot

Pi extension that runs [cramt/m365-copilot-proxy](https://github.com/cramt/m365-copilot-proxy) and registers it as an `openai-completions` provider. Auth, tokens, streaming and tool-call emulation all stay in the proxy.

## Install

The upstream proxy is not on npm yet, so build it once:

```bash
git clone https://github.com/cramt/m365-copilot-proxy && cd m365-copilot-proxy
pnpm install && pnpm build
export M365_PROXY_BIN=$PWD/packages/proxy/bin/m365-proxy.mjs   # or put m365-proxy on PATH
pi install npm:pi-m365-copilot   # or: pi -e ./index.ts
```

Then `/model` -> M365 Copilot -> GPT-5.5 Think Deeper.

## Behaviour

- The proxy starts on a free loopback port when an `m365` model is selected or first used (not at Pi launch).
- A random per-process `M365_PROXY_KEY` is used; `M365_ENABLE_INTERACTIVE_APPROVAL=1` is set unless you already set it.
- Only the child this extension spawned is stopped, on Pi exit.
- Env: `M365_PROXY_BIN` (command, default `m365-proxy`), `M365_PROXY_PORT` (default: random free port).

## Test

`npm test` runs a real Pi against `test/fake-proxy.mjs` (no M365 account needed). Real Entra login, token reuse and real tool emulation can only be checked with a subscription.
