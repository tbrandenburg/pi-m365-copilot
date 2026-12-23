#!/usr/bin/env node
// Stand-in for m365-proxy: same CLI contract (port argv, M365_PROXY_KEY), OpenAI-compatible.
import { createServer } from "node:http";
import { appendFileSync } from "node:fs";

const port = Number(process.argv[2]);
const key = process.env.M365_PROXY_KEY;
const log = (o) => process.env.FAKE_LOG && appendFileSync(process.env.FAKE_LOG, JSON.stringify(o) + "\n");
log({ start: process.pid, port, host: process.env.HOST, interactive: process.env.M365_ENABLE_INTERACTIVE_APPROVAL });
if (process.env.FAKE_CRASH) process.exit(3);

const sse = (res, deltas, finish) => {
  res.writeHead(200, { "content-type": "text/event-stream" });
  const send = (delta, fr) =>
    res.write(`data: ${JSON.stringify({ id: "c1", object: "chat.completion.chunk", model: "x", choices: [{ index: 0, delta, finish_reason: fr ?? null }] })}\n\n`);
  deltas.forEach((d) => send(d));
  send({}, finish);
  res.end("data: [DONE]\n\n");
};

createServer((req, res) => {
  if (req.headers.authorization !== `Bearer ${key}`) return res.writeHead(401).end("unauthorized");
  if (req.url === "/v1/models") {
    return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ object: "list", data: [{ id: "gpt-5.5-think-deeper" }] }));
  }
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const j = JSON.parse(body || "{}");
    log({ url: req.url, roles: j.messages?.map((m) => m.role), stream_options: j.stream_options, reasoning_effort: j.reasoning_effort, model: j.model });
    const last = j.messages.at(-1);
    if (last.role === "tool") return sse(res, [{ role: "assistant", content: "TOOLDONE" }], "stop");
    const text = JSON.stringify(last.content);
    if (text.includes("WRITEFILE")) {
      const args = JSON.stringify({ path: process.env.FAKE_TARGET, content: "written by tool\n" });
      return sse(res, [{ role: "assistant", tool_calls: [{ index: 0, id: "call_1", type: "function", function: { name: "write", arguments: args } }] }], "tool_calls");
    }
    sse(res, [{ role: "assistant", content: "HELLO" }, { content: " FROM FAKE" }], "stop");
  });
}).listen(port, "127.0.0.1");
