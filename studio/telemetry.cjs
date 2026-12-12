const os = require("node:os");
const { execFile } = require("node:child_process");
let previous,
  graphics = null,
  nextQuery = 0;
function sampleGraphics() {
  if (Date.now() < nextQuery) return;
  nextQuery = Date.now() + 5000;
  execFile(
    "nvidia-smi",
    [
      "--query-gpu=utilization.gpu,memory.used,memory.total",
      "--format=csv,noheader,nounits",
    ],
    { timeout: 1200, windowsHide: true, maxBuffer: 8192 },
    (error, output) => {
      if (error) {
        graphics = null;
        if (error.code === "ENOENT") nextQuery = Infinity;
        return;
      }
      const devices = output
        .trim()
        .split(/\r?\n/)
        .map((line) => line.split(",").map(Number))
        .filter((a) => a.length === 3 && a.every(Number.isFinite));
      graphics = devices.length ? devices.sort((a, b) => b[0] - a[0])[0] : null;
    },
  );
}
function sample() {
  sampleGraphics();
  const now = os
    .cpus()
    .reduce(
      (acc, cpu) => ({
        idle: acc.idle + cpu.times.idle,
        total: acc.total + Object.values(cpu.times).reduce((a, b) => a + b, 0),
      }),
      { idle: 0, total: 0 },
    );
  const elapsed = previous ? now.total - previous.total : 0;
  const cpu = elapsed
    ? Math.max(
        0,
        Math.min(100, 100 * (1 - (now.idle - previous.idle) / elapsed)),
      )
    : null;
  previous = now;
  return {
    cpu,
    gpu: graphics?.[0] ?? null,
    vram: graphics ? graphics.slice(1).map((m) => m / 1024) : null,
    ram: (os.totalmem() - os.freemem()) / 2 ** 30,
    total: os.totalmem() / 2 ** 30,
  };
}
module.exports = { sample };
