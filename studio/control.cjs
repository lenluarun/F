const { createServer } = require("node:http");
const { randomBytes } = require("node:crypto");
const { WebSocketServer } = require("./desk/ws.cjs");
function validCommand(c) {
  if (!c || typeof c !== "object") return false;
  const { action, value } = c;
  if (["play", "pause", "stop", "next", "sync"].includes(action)) return true;
  if (action === "blackout") return typeof value === "boolean";
  if (action === "column")
    return Number.isInteger(value) && value >= 1 && value <= 10;
  if (action === "bpm")
    return Number.isFinite(value) && value >= 30 && value <= 300;
  return (
    ["master", "cross", "volume"].includes(action) &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}
async function listen(send) {
  const token = randomBytes(24).toString("hex");
  let state = {},
    closed = false;
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: 2048,
    perMessageDeflate: false,
  });
  function authorize(req) {
    return (
      !closed &&
      !req.headers.origin &&
      req.headers.authorization === "Bearer " + token
    );
  }
  function command(raw) {
    try {
      const c = JSON.parse(raw);
      if (!closed && validCommand(c)) {
        send({ action: c.action, value: c.value });
        return true;
      }
    } catch {}
    return false;
  }
  const server = createServer((req, res) => {
    function reply(status, data) {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    }
    if (!authorize(req)) return reply(401, { error: "Unauthorized" });
    if (req.url === "/state" && req.method === "GET") return reply(200, state);
    if (req.url !== "/command" || req.method !== "POST")
      return reply(404, { error: "Unknown endpoint" });
    let body = "";
    req.on("error", () => res.destroy());
    req.on("data", (chunk) => {
      if (body.length < 2049) body += chunk;
    });
    req.on("end", () => {
      const accepted = body.length <= 2048 && command(body);
      reply(accepted ? 202 : 400, { accepted });
    });
  });
  server.on("upgrade", (req, socket, head) => {
    socket.on("error", () => socket.destroy());
    if (!authorize(req) || req.url !== "/live") return socket.destroy();
    sockets.handleUpgrade(req, socket, head, (ws) => {
      ws.on("error", () => ws.terminate());
      ws.on("message", (data) => {
        if (!command(data)) ws.close(1008, "Invalid command");
      });
      ws.send(JSON.stringify(state));
    });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    port: server.address().port,
    token,
    update(data) {
      state = data;
      for (const ws of sockets.clients)
        if (ws.readyState === 1 && ws.bufferedAmount < 65536)
          ws.send(JSON.stringify(state));
    },
    close() {
      closed = true;
      for (const ws of sockets.clients) ws.terminate();
      sockets.close();
      server.close();
      server.closeAllConnections();
    },
  };
}
module.exports = { listen, validCommand };
