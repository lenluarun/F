// Forward LTC, non-drop, nominal 24–30 frames per second. A transition
// at the midpoint of a bit cell encodes a one in biphase mark coding.
class LinearTimecode extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.fps = options?.processorOptions?.fps;
    this.bits = new Uint8Array(80);
    this.count = 0;
    this.edge = 0;
    this.sign = 0;
    this.half = false;
    this.sync = 0;
  }
  read(start, length) {
    let n = 0;
    for (let i = 0; i < length; i++)
      n |= this.bits[(this.count + start + i) % 80] << i;
    return n;
  }
  digit(offset, length) {
    const low = this.read(offset, 4);
    return low > 9 ? 100 : low + 10 * this.read(offset + 8, length);
  }
  bit(value) {
    this.bits[this.count % 80] = value;
    this.count++;
    this.sync = ((this.sync << 1) | value) & 65535;
    if (this.sync !== 0x3ffd || this.count < 80 || this.read(10, 1)) return;
    const f = this.digit(0, 2),
      s = this.digit(16, 3),
      m = this.digit(32, 3),
      h = this.digit(48, 2);
    if (f < Math.ceil(this.fps || 30) && s < 60 && m < 60 && h < 24)
      this.port.postMessage(((h * 60 + m) * 60 + s) * 100 + f);
  }
  process(inputs) {
    const audio = inputs[0]?.[0];
    if (!audio) return true;
    for (let i = 0; i < audio.length; i++) {
      this.edge++;
      const next = audio[i] > 0.05 ? 1 : audio[i] < -0.05 ? -1 : this.sign;
      if (next === this.sign) continue;
      this.sign = next;
      const seconds = this.edge / sampleRate;
      this.edge = 0;
      if (seconds < 0.00015 || seconds > 0.00062) {
        this.half = false;
        this.sync = 0;
        this.count = 0;
        continue;
      }
      if (seconds < (this.fps ? 0.75 / (80 * this.fps) : 0.000335)) {
        if (this.half) this.bit(1);
        this.half = !this.half;
      } else {
        this.half = false;
        this.bit(0);
      }
    }
    return true;
  }
}
registerProcessor("stageworks-ltc", LinearTimecode);
