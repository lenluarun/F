const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { WebSocket } = require("ws");
const { listen } = require("../studio/control.cjs");
const { Lighting } = require("../studio/artnet.cjs");
test("Local API rejects unauthenticated and invalid changes and delivers valid commands", async () => {
  const changes = [];
  const server = await listen((c) => changes.push(c));
  try {
    const url = "http://127.0.0.1:" + server.port;
    const headers = { authorization: "Bearer " + server.token };
    server.update({ master: 1 });
    assert.equal((await fetch(url + "/state")).status, 401);
    assert.deepEqual(await (await fetch(url + "/state", { headers })).json(), {
      master: 1,
    });
    for (const value of [2, 0.7]) {
      const r = await fetch(url + "/command", {
        headers,
        method: "POST",
        body: JSON.stringify({ action: "master", value }),
      });
      assert.equal(r.status, value === 2 ? 400 : 202);
    }
    const ws = new WebSocket(url.replace("http", "ws") + "/live", { headers });
    const [data] = await once(ws, "message");
    assert.equal(JSON.parse(data).master, 1);
    ws.send(JSON.stringify({ action: "column", value: 10 }));
    ws.close();
    await once(ws, "close");
    assert.deepEqual(changes, [
      { action: "master", value: 0.7 },
      { action: "column", value: 10 },
    ]);
  } finally {
    server.close();
  }
});
test("RGBW universe boundary and ArtSync", () => {
  const fixture = new Lighting(() => {}),
    packets = [];
  fixture.mode = "output";
  fixture.sequence = 0;
  fixture.socket = { send: (packet) => packets.push(packet) };
  fixture.config = { channels: 4, count: 129, universe: 8, sync: true };
  fixture.pixels(new Uint8Array(516).fill(42));
  assert.deepEqual(
    packets.map((p) => p.length),
    [530, 22, 14],
  );
  assert.equal(packets[1].readUInt16LE(14), 9);
  assert.equal(packets[2].readUInt16LE(8), 0x5200);
});
