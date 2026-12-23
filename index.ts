import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const PROVIDER = "m365";
const VENDORED = fileURLToPath(new URL("./vendor/m365-copilot-proxy/packages/proxy/bin/m365-proxy.mjs", import.meta.url));
const BIN = process.env.M365_PROXY_BIN || VENDORED;
const READY_MS = 60_000;

const key = randomBytes(24).toString("hex");

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const srv = createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const port = (srv.address() as { port: number }).port;
      srv.close(() => resolve(port));
    });
  });

const model = (id: string, name: string) => ({
  type: "chat" as const,
  id,
  name,
  reasoning: false,
  input: ["text" as const],
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  contextWindow: 128000,
  maxTokens: 16384,
  compat: {
    supportsDeveloperRole: false,
    supportsReasoningEffort: false,
    supportsUsageInStreaming: false,
  },
});

export default async function (pi: ExtensionAPI) {
  const port = Number(process.env.M365_PROXY_PORT) || (await freePort());
  const base = `http://127.0.0.1:${port}/v1`;
  let child: ChildProcess | undefined;
  let ready: Promise<void> | undefined;

  pi.registerProvider(PROVIDER, {
    name: "M365 Copilot",
    baseUrl: base,
    apiKey: key,
    api: "openai-completions",
    models: [
      model("gpt-5.5-think-deeper", "GPT-5.5 Think Deeper"),
      model("m365-copilot", "M365 Copilot (Auto)"),
    ],
  });

  const stop = () => {
    const proc = child;
    child = undefined;
    ready = undefined;
    if (!proc || proc.exitCode !== null || proc.killed) return;
    proc.kill("SIGTERM");
    setTimeout(() => proc.exitCode === null && proc.kill("SIGKILL"), 3000).unref();
  };

  const start = () =>
    new Promise<void>((resolve, reject) => {
      const proc = spawn(process.execPath, [BIN, String(port)], {
        stdio: ["ignore", "ignore", "pipe"],
        env: {
          M365_ENABLE_INTERACTIVE_APPROVAL: "1",
          ...process.env,
          M365_PROXY_KEY: key,
          HOST: "127.0.0.1",
        },
      });
      child = proc;
      let err = "";
      proc.stderr?.on("data", (d) => (err = (err + d).slice(-2000)));
      let dead = false;
      const fail = (msg: string) => {
        dead = true;
        reject(new Error(`m365-proxy: ${msg}${err ? `\n${err.trim()}` : ""}`));
      };
      proc.once("error", (e) => fail(`cannot start (${e.message})`));
      proc.once("exit", (code, sig) => {
        if (child === proc) child = undefined;
        fail(`exited (${sig ?? code})`);
      });
      const deadline = Date.now() + READY_MS;
      const poll = async () => {
        while (!dead) {
          if (Date.now() > deadline) return fail("not ready after 60s");
          const ok = await fetch(`${base}/models`, { headers: { authorization: `Bearer ${key}` } })
            .then((r) => r.ok)
            .catch(() => false);
          if (ok) return resolve();
          await new Promise((r) => setTimeout(r, 250));
        }
      };
      void poll();
    });

  const ensure = () => {
    ready ??= start().catch((e) => {
      stop();
      throw e;
    });
    return ready;
  };

  pi.on("session_start", (_e, ctx) => {
    if (ctx.model?.provider === PROVIDER) void ensure().catch((e) => ctx.ui.notify(String(e.message), "error"));
  });
  pi.on("model_select", (e, ctx) => {
    if (e.model.provider === PROVIDER) void ensure().catch((err) => ctx.ui.notify(String(err.message), "error"));
  });
  pi.on("before_provider_request", async (_e, ctx) => {
    if (ctx.model?.provider === PROVIDER) await ensure();
  });
  pi.on("session_shutdown", stop);
  process.once("exit", stop);
}
