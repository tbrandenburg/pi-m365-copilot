import { test } from "node:test";
import assert from "node:assert/strict";
import { findBrowser, type Fs } from "../browser.ts";

const fsWith = (files: string[], dirs: Record<string, string[]> = {}): Fs => ({
  exists: (p) => files.includes(p) || p in dirs,
  list: (p) => dirs[p] ?? [],
});
const WIN = { LOCALAPPDATA: "C:\\Users\\u\\AppData\\Local", ProgramFiles: "C:\\Program Files", "ProgramFiles(x86)": "C:\\Program Files (x86)" };
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

test("valid explicit CHROMIUM_PATH wins over Edge", () => {
  const fs = fsWith(["D:\\my\\chrome.exe", EDGE]);
  assert.equal(findBrowser({ ...WIN, CHROMIUM_PATH: "D:\\my\\chrome.exe" }, "win32", fs), "D:\\my\\chrome.exe");
});

test("invalid explicit CHROMIUM_PATH falls through to Edge", () => {
  assert.equal(findBrowser({ ...WIN, CHROMIUM_PATH: "D:\\gone.exe" }, "win32", fsWith([EDGE])), EDGE);
});

test("Edge is used when Playwright chromium revision is missing", () => {
  const pw = "C:\\Users\\u\\AppData\\Local\\ms-playwright";
  const fs = fsWith([EDGE], { [pw]: ["chromium-1100"] });
  assert.equal(findBrowser(WIN, "win32", fs), EDGE);
});

test("newest installed Playwright chromium is used when no Edge/Chrome", () => {
  const pw = "C:\\Users\\u\\AppData\\Local\\ms-playwright";
  const newest = `${pw}\\chromium-1208\\chrome-win64\\chrome.exe`;
  const fs = fsWith([newest, `${pw}\\chromium-1100\\chrome-win64\\chrome.exe`], { [pw]: ["chromium-1100", "chromium-1208", "ffmpeg-1"] });
  assert.equal(findBrowser(WIN, "win32", fs), newest);
});

test("nothing found returns undefined so Playwright's default applies", () => {
  assert.equal(findBrowser(WIN, "win32", fsWith([])), undefined);
  assert.equal(findBrowser({}, "linux", fsWith([])), undefined);
  assert.equal(findBrowser({}, "darwin", fsWith([])), undefined);
});

test("linux prefers chromium before Edge, mac finds Edge", () => {
  assert.equal(findBrowser({}, "linux", fsWith(["/usr/bin/microsoft-edge", "/usr/bin/chromium"])), "/usr/bin/chromium");
  const mac = "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";
  assert.equal(findBrowser({}, "darwin", fsWith([mac])), mac);
});
