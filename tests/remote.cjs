const test = require("node:test"),
  assert = require("node:assert/strict"),
  https = require("node:https"),
  fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path");
const { remote } = require("../studio/remote.cjs");
test("Remote requires authentication, remembers devices and revokes access", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "stage-net-")),
    commands = [];
  const server = remote(
    dir,
    () => ["127.0.0.1"],
    (c) => commands.push(c),
  );
  t.after(async () => {
    server.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const config = {
    host: "127.0.0.1",
    port: 40000 + Math.floor(Math.random() * 15000),
    password: "a remote test",
  };
  await assert.rejects(server.manage("start", { ...config, password: "x" }));
  const { url, qr, fingerprint } = await server.manage("start", config);
  assert.ok(qr.startsWith("data:image/"));
  let cookie = "";
  function call(route, data, origin = url) {
    return new Promise((resolve, reject) => {
      const req = https.request(
        url + route,
        {
          agent: false,
          rejectUnauthorized: false,
          method: data ? "POST" : "GET",
          headers: {
            Cookie: cookie,
            Origin: origin,
            "Content-Type": "application/json",
          },
        },
        (res) => {
          assert.equal(
            res.socket.getPeerCertificate().fingerprint256,
            fingerprint,
          );
          if (res.headers["set-cookie"]) {
            const c = res.headers["set-cookie"][0];
            assert.match(c, /HttpOnly; Secure; SameSite=Strict/);
            cookie = c.split(";")[0];
          }
          res.resume();
          res.on("end", () => resolve(res.statusCode));
        },
      );
      req.on("error", reject);
      req.end(data ? JSON.stringify(data) : undefined);
    });
  }
  assert.equal(await call("/"), 200);
  assert.equal(await call("/state"), 401);
  assert.equal(await call("/login", { password: "bad" }), 401);
  assert.equal(await call("/login", { password: config.password }), 200);
  assert.equal(await call("/state"), 200);
  const c = { action: "column", value: 3 };
  assert.equal(await call("/command", c, "https://example.org"), 403);
  assert.equal(await call("/command", { action: "bogus" }), 400);
  assert.equal(await call("/command", c), 202);
  assert.deepEqual(commands, [c]);
  await server.manage("stop");
  config.password = "";
  await server.manage("start", config);
  assert.equal(await call("/state"), 200);
  await server.manage("revoke");
  await server.manage("start", config);
  assert.equal(await call("/state"), 401);
});
