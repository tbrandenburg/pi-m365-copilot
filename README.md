# pi-m365-copilot

Use your Microsoft 365 Copilot licence as a model in [Pi](https://pi.dev). A thin extension around the unmodified [cramt/m365-copilot-proxy](https://github.com/cramt/m365-copilot-proxy).

```
/model  ->  M365 Copilot  ->  Claude Sonnet 5.5 | Claude Opus 5.5 | GPT-6.2 | GPT-6.2 Sol | ...
```

## Why

- **No second terminal, no `models.json` editing, no copied tokens.** The extension starts the proxy when you first use an M365 model and stops it when Pi exits.
- **Nothing reimplemented.** Sign-in, token refresh, streaming and tool calling all stay in the upstream proxy, so upgrading it upgrades them.
- **Not included:** personal Microsoft accounts (upstream rejects them), a shared proxy across Pi processes, a config UI.

## Requirements

- Node.js 24+, pnpm 10+, git, GNU make
- A **work or school (Entra) account** with M365 Copilot. Personal accounts do not work.

## Quick start

```bash
git clone --recurse-submodules https://github.com/tbrandenburg/pi-m365-copilot
cd pi-m365-copilot
make install     # builds the pinned upstream proxy, adds the project-local Pi shim
make run         # starts Pi here; accept the "trust project" prompt
```

In Pi, run `/model`, pick an M365 model and send a message. The first request opens a browser for Entra sign-in; later runs reuse the proxy's token cache (`~/.config/opencode-m365/msal-cache.json`).

Check it from the shell:

```bash
pi -e ./index.ts --provider m365 --model gpt-6.2-sol -p "Reply with exactly: pong"
# pong
```

To use it from any directory instead, run `pi install /path/to/pi-m365-copilot`.

## Supported models

Registered in Pi by this extension (ids as the proxy serves them). Whether your seat may use one is decided by Microsoft; some need a premium licence.

- `m365/claude-sonnet-5.5`
- `m365/claude-opus-5.5`
- `m365/gpt-6.2`
- `m365/gpt-6.2-sol`
- `m365/gpt-6.1-sol`
- `m365/gpt-6-sol`
- `m365/gpt-6-think-deeper`
- `m365/gpt-5.6-think-deeper`
- `m365/gpt-5.5-think-deeper`
- `m365/claude-sonnet-5`
- `m365/claude-opus-4.8`
- `m365/claude-sonnet-4.6`
- `m365/mai-flash`
- `m365/m365-copilot`

The proxy knows more (`GET /v1/models` lists 82 entries). Credit-charged models (astra, fable) and the cowork/code runtimes are left out on purpose.

## Use with other agents

The upstream proxy also runs standalone, sharing the same login cache. Start it in one terminal:

```bash
export M365_PROXY_KEY=pick-a-secret
node vendor/m365-copilot-proxy/packages/proxy/bin/m365-proxy.mjs 4143   # binds 127.0.0.1
```

Then point an agent at `http://127.0.0.1:4143/v1` with that key. Model ids come from `GET /v1/models`.

**opencode** (verified with v2.5.1). `--standalone` is needed for the inline config to reach opencode's server:

```bash
OPENCODE_CONFIG_CONTENT='{"provider":{"m365":{"npm":"@ai-sdk/openai-compatible","name":"M365","options":{"baseURL":"http://127.0.0.1:4143/v1","apiKey":"'"$M365_PROXY_KEY"'"},"models":{"gpt-6.2-sol":{"name":"GPT-6.2 Sol"}}}}}' \
  opencode --standalone run -m m365/gpt-6.2-sol "your prompt"
```

**Others**, per the upstream README and not tested here:

| Agent | Setting |
|---|---|
| Any OpenAI client | Base URL `http://127.0.0.1:4143/v1`, API key = `M365_PROXY_KEY` |
| Codex | `base_url = "http://127.0.0.1:4143/v1"`, `wire_api = "responses"` |
| Claude Code | `ANTHROPIC_BASE_URL=http://127.0.0.1:4143`, plus `M365_HARNESS_PROMPT=lean` on the proxy |

Keep the proxy on loopback and keep the key set: it spends your signed-in account for anyone who can reach it.

## Configuration

All optional; everything else is the upstream proxy's own environment.

| Variable | Default | Purpose |
|---|---|---|
| `M365_PROXY_PORT` | random free port | Loopback port for the proxy |
| `M365_PROXY_BIN` | vendored build | Path to another `m365-proxy.mjs` |
| `CHROMIUM_PATH` | auto: Edge/Chrome, else Playwright Chromium | Browser for the sign-in |
| `M365_NO_INTERACTIVE=1` | off | Never open a browser |
| `M365_CACHE_FILE` | `~/.config/opencode-m365/msal-cache.json` | Token cache location |

## Troubleshooting

- **"No cached token ... cannot authenticate"**: the proxy is running but not signed in. Unset `M365_NO_INTERACTIVE` and send a message to get the browser prompt.
- **No browser opens**: install one (`npx playwright install chromium`) or set `CHROMIUM_PATH`.
- **M365 models missing in `/model`**: the project is not trusted yet, or you are outside this repo. Use `pi install`.
- **A model is refused**: some need a premium seat. That is decided by Microsoft, not this extension.

## Development

```bash
make test    # unit tests + real Pi against the real proxy (no account needed)
make clean   # remove build output and the shim
```

`test`, `lint` and `stop` need Git Bash or WSL on Windows. The submodule points at a fork with one patch on top of upstream (a repeated `bash` block with a glued closer was read as no tool call, [cramt/m365-copilot-proxy#239](https://github.com/cramt/m365-copilot-proxy/issues/239)); switch `.gitmodules` back once upstream has it. To update upstream: check out a new commit in `vendor/m365-copilot-proxy`, run `make install`, commit the submodule pointer.

## Status

Verified with a real Pi and real proxy: provider listing, lazy start, a streamed reply from `gpt-6.2-sol` using a cached login, and no orphan process after exit. Not yet verified: the first interactive Entra sign-in through this extension, tool calls and file edits, Windows end to end.

## License

[MIT](LICENSE). Not affiliated with Microsoft or Pi.
