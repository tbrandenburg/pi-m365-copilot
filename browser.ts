import { existsSync, readdirSync } from "node:fs";
import { posix, win32 } from "node:path";

type Env = Record<string, string | undefined>;
export type Fs = { exists: (p: string) => boolean; list: (p: string) => string[] };

const realFs: Fs = { exists: existsSync, list: (p) => readdirSync(p) };

/**
 * Browser for the proxy's Playwright login, passed as CHROMIUM_PATH. The proxy honours that
 * variable but its own fallback uses `command -v` (absent on Windows) and never tries Edge.
 * Order: a valid CHROMIUM_PATH, Edge/Chrome, then an installed Playwright chromium.
 * Returns undefined when nothing is found so Playwright keeps its default behaviour.
 */
export function findBrowser(env: Env = process.env, platform: string = process.platform, fs: Fs = realFs): string | undefined {
  if (env.CHROMIUM_PATH && fs.exists(env.CHROMIUM_PATH)) return env.CHROMIUM_PATH;
  const found = (list: string[]) => list.find((p) => fs.exists(p));

  if (platform === "darwin") {
    return found([
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ]);
  }
  if (platform !== "win32") {
    return found(["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/usr/bin/microsoft-edge"].map((p) => posix.normalize(p)));
  }

  const roots = [env["ProgramFiles(x86)"], env.ProgramFiles, env.LOCALAPPDATA].filter((r): r is string => !!r);
  const apps = found(roots.flatMap((r) => [
    win32.join(r, "Microsoft", "Edge", "Application", "msedge.exe"),
    win32.join(r, "Google", "Chrome", "Application", "chrome.exe"),
  ]));
  if (apps) return apps;

  const pw = env.PLAYWRIGHT_BROWSERS_PATH || (env.LOCALAPPDATA && win32.join(env.LOCALAPPDATA, "ms-playwright"));
  if (!pw || !fs.exists(pw)) return undefined;
  const revisions = fs.list(pw)
    .filter((n) => /^chromium-\d+$/.test(n))
    .sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)));
  return found(revisions.map((d) => win32.join(pw, d, "chrome-win64", "chrome.exe")));
}
