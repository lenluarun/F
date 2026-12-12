const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("node:vm"),
  fs = require("node:fs");
for (const rate of [24, 25, 30])
  test("Forward LTC at " + rate + " fps", () => {
    let Decoder;
    const sampleRate = 48000,
      received = [];
    vm.runInNewContext(fs.readFileSync("studio/ltc-worklet.js", "utf8"), {
      sampleRate,
      AudioWorkletProcessor: class {},
      registerProcessor: (_, c) => (Decoder = c),
    });
    const d = new Decoder();
    d.port = { postMessage: (n) => received.push(n) };
    const bits = Array(64).fill(0);
    for (const [off, n] of [
      [0, 12],
      [16, 34],
      [32, 56],
      [48, 7],
    ]) {
      for (let i = 0; i < 4; i++) {
        bits[off + i] = (n % 10 >> i) & 1;
        bits[off + 8 + i] = (Math.floor(n / 10) >> i) & 1;
      }
    }
    bits.push(...Array.from("0011111111111101", Number));
    let sample = 1;
    const block = [];
    for (let frame = 0; frame < 3; frame++)
      for (const bit of bits) {
        sample *= -1;
        for (let i = 0; i < sampleRate / (rate * 80); i++) {
          if (bit && i === Math.round(sampleRate / (rate * 160))) sample *= -1;
          block.push(sample);
        }
      }
    d.process([[block]]);
    assert.equal(received.at(-1), ((7 * 60 + 56) * 60 + 34) * 100 + 12);
  });
