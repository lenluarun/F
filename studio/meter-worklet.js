// Four-phase windowed-sinc interpolation estimates intersample peaks.
// Report RMS over the same time interval as the displayed peak.
class StereoMeter extends AudioWorkletProcessor {
  constructor() {
    super();
    this.count = 0;
    this.cursor = 0;
    this.energy = [0, 0];
    this.peak = [0, 0];
    this.history = [new Float32Array(12), new Float32Array(12)];
    this.kernel = Array.from({ length: 3 }, (_, phase) => {
      const taps = Array.from({ length: 12 }, (_, k) => {
        const x = k - 5 - (phase + 1) / 4;
        return (
          (Math.sin(Math.PI * x) / (Math.PI * x)) *
          (0.5 - 0.5 * Math.cos((2 * Math.PI * (k + 0.5)) / 12))
        );
      });
      const sum = taps.reduce((a, b) => a + b);
      return taps.map((x) => x / sum);
    });
  }
  process(inputs) {
    const left = inputs[0]?.[0];
    if (!left) return true;
    for (let i = 0; i < left.length; i++) {
      for (let c = 0; c < 2; c++) {
        const sample = (inputs[0][c] || left)[i],
          ring = this.history[c];
        ring[this.cursor] = sample;
        this.energy[c] += sample * sample;
        this.peak[c] = Math.max(this.peak[c], Math.abs(sample));
        for (const k of this.kernel) {
          let v = 0;
          for (let j = 0; j < 12; j++)
            v += ring[(this.cursor + 1 + j) % 12] * k[j];
          this.peak[c] = Math.max(this.peak[c], Math.abs(v));
        }
      }
      this.cursor = (this.cursor + 1) % 12;
      this.count++;
      if (this.count >= Math.round(sampleRate / 60)) {
        const db = (x) => Math.max(-90, 20 * Math.log10(Math.max(1e-6, x)));
        this.port.postMessage({
          rms: this.energy.map((x) => db(Math.sqrt(x / this.count))),
          peak: this.peak.map(db),
          block: left.length,
        });
        this.energy.fill(0);
        this.peak.fill(0);
        this.count = 0;
      }
    }
    return true;
  }
}
registerProcessor("stageworks-meter", StereoMeter);
