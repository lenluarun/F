const dgram = require("node:dgram");
const { isIPv4 } = require("node:net");
const { networkInterfaces } = require("node:os");
const magic = Buffer.from("Art-Net\0", "ascii"),
  port = 6454;
function localInterfaces() {
  return [
    ...new Set([
      "127.0.0.1",
      ...Object.values(networkInterfaces())
        .flat()
        .filter((a) => a?.family === "IPv4" && !a.internal)
        .map((a) => a.address),
    ]),
  ];
}
class Lighting {
  constructor(notify) {
    this.notify = notify;
    this.socket = null;
    this.mode = "off";
  }
  close() {
    const sock = this.socket;
    this.socket = null;
    this.mode = "off";
    if (sock) {
      sock.removeAllListeners("message");
      sock.close();
    }
  }
  async configure(config) {
    this.close();
    if (config.mode === "off") return;
    if (
      !["input", "output"].includes(config.mode) ||
      !Number.isInteger(config.universe) ||
      config.universe < 0 ||
      config.universe > 32767
    )
      throw Error("Choose a valid Art-Net universe (0–32767).");
    if (config.mode === "input" && !localInterfaces().includes(config.host))
      throw Error("Select a local IPv4 interface.");
    if (
      config.mode === "output" &&
      (!isIPv4(config.host) ||
        Number(config.host.split(".")[0]) >= 224 ||
        config.host.startsWith("0.") ||
        config.host.endsWith(".255"))
    )
      throw Error("Enter the unicast IPv4 address of the receiving device.");
    const channels = config.channels ?? 3,
      extra = config.extra ?? 0;
    if (
      config.mode === "output" &&
      (![1, 3, 4].includes(channels) ||
        !Number.isInteger(extra) ||
        extra < 0 ||
        extra > 32 ||
        config.universe +
          Math.ceil(
            (config.count * channels + extra) /
              (Math.floor(512 / channels) * channels),
          ) >
          32768 ||
        !Number.isInteger(config.count) ||
        config.count < 1 ||
        config.count > 4096)
    )
      throw Error("Check the pixel count and universe range.");
    const sock = dgram.createSocket("udp4");
    this.socket = sock;
    this.sequence = 0;
    this.config = config;
    await new Promise((resolve, reject) => {
      sock.on("error", (e) => {
        if (this.socket === sock) {
          this.close();
          this.notify("lighting-error", e.message);
        }
        reject(e);
      });
      sock.bind(
        config.mode === "input" ? port : 0,
        config.mode === "input" ? config.host : "0.0.0.0",
        resolve,
      );
    });
    this.mode = config.mode;
    if (this.mode === "input") {
      let previous;
      sock.on("message", (packet) => {
        if (
          packet.length < 20 ||
          !packet.subarray(0, 8).equals(magic) ||
          packet.readUInt16LE(8) !== 0x5000 ||
          packet.readUInt16BE(10) < 14 ||
          packet.readUInt16LE(14) !== config.universe
        )
          return;
        const len = packet.readUInt16BE(16);
        if (len < 2 || len > 512 || len % 2 || packet.length !== 18 + len)
          return;
        const levels = packet.subarray(18, 18 + Math.min(len, 12));
        if (previous?.equals(levels)) return;
        previous = Buffer.from(levels);
        this.notify("lighting-levels", Array.from(levels));
      });
    }
  }
  pixels(rgb) {
    if (this.mode !== "output" || !(rgb instanceof Uint8Array)) return;
    const { count, channels = 3, host, universe, sync } = this.config;
    if (rgb.length !== count * channels + (this.config.extra ?? 0)) return;
    this.sequence = (this.sequence % 255) + 1;
    const stride = Math.floor(512 / channels) * channels;
    for (let start = 0; start < rgb.length; start += stride) {
      const chunk = rgb.subarray(start, start + stride),
        size = chunk.length + (chunk.length % 2);
      const packet = Buffer.alloc(18 + size);
      magic.copy(packet);
      packet.writeUInt16LE(0x5000, 8);
      packet.writeUInt16BE(14, 10);
      packet[12] = this.sequence;
      packet.writeUInt16LE(universe + start / stride, 14);
      packet.writeUInt16BE(size, 16);
      packet.set(chunk, 18);
      this.socket.send(packet, port, host);
    }
    if (sync) {
      const packet = Buffer.alloc(14);
      magic.copy(packet);
      packet.writeUInt16LE(0x5200, 8);
      packet.writeUInt16BE(14, 10);
      this.socket.send(packet, port, host);
    }
  }
}
module.exports = { Lighting, localInterfaces };
