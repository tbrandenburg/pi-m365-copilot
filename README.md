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

`test`, `lint` and `stop` need Git Bash or WSL on Windows. To update upstream: check out a new commit in `vendor/m365-copilot-proxy`, run `make install`, commit the submodule pointer.

## Status

Verified with a real Pi and real proxy: provider listing, lazy start, a streamed reply from `gpt-6.2-sol` using a cached login, and no orphan process after exit. Not yet verified: the first interactive Entra sign-in through this extension, tool calls and file edits, Windows end to end.

## License

[MIT](LICENSE). Not affiliated with Microsoft or Pi.
