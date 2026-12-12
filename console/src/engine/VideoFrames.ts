import {
  Input,
  MP4,
  WEBM,
  MATROSKA,
  QTFF,
  UrlSource,
  EncodedPacketSink,
  type EncodedPacket,
} from "mediabunny";
// Bound decoded frames to a short runway. The media element supplies the audio clock and fallback picture.
export class VideoFrames {
  private input: Input;
  failure = "";
  private fail(error: unknown) {
    this.failure = String(error);
    this.close();
  }
  private decoder?: VideoDecoder;
  private sink?: EncodedPacketSink;
  private config?: VideoDecoderConfig;
  private next?: EncodedPacket | null;
  private frames: VideoFrame[] = [];
  private last = -1;
  private busy = false;
  private closed = false;
  private origin = 0;
  constructor(url: string) {
    this.input = new Input({
      formats: [MP4, WEBM, MATROSKA, QTFF],
      source: new UrlSource(url, { getRetryDelay: () => null }),
    });
    void this.open().catch((err) => this.fail(err));
  }
  private async open() {
    const track = await this.input.getPrimaryVideoTrack();
    if (!track || this.closed) return;
    const config = await track.getDecoderConfig();
    if (!config || this.closed) return;
    const preferred = {
      ...config,
      hardwareAcceleration: "prefer-hardware" as const,
    };
    this.config = (await VideoDecoder.isConfigSupported(preferred)).supported
      ? preferred
      : config;
    if (
      !(await VideoDecoder.isConfigSupported(this.config)).supported ||
      this.closed
    )
      return;
    this.origin = await track.getFirstTimestamp();
    if (this.closed) return;
    this.sink = new EncodedPacketSink(track);
    this.decoder = new VideoDecoder({
      output: (frame) => {
        if (this.closed) frame.close();
        else this.frames.push(frame);
      },
      error: (err) => this.fail(err),
    });
    this.decoder.configure(this.config);
  }
  current(time: number) {
    if (this.closed || !this.decoder || !this.sink || !this.config) return null;
    const t = time + this.origin,
      seek = this.last < 0 || t < this.last - 0.045 || t - this.last > 0.5;
    if (!this.busy) {
      this.last = t;
      if (seek) {
        this.decoder.reset();
        this.decoder.configure(this.config);
        this.frames.splice(0).forEach((f) => f.close());
        this.next = undefined;
      }
      if (this.frames.length < 6 && this.next !== null) {
        this.busy = true;
        void this.fill(t)
          .catch((err) => this.fail(err))
          .finally(() => (this.busy = false));
      }
    }
    while (this.frames.length > 1 && this.frames[1].timestamp <= t * 1e6)
      this.frames.shift()!.close();
    const f = this.frames[0];
    return f && Math.abs(f.timestamp / 1e6 - t) < 0.15 ? f : null;
  }
  private async fill(t: number) {
    const sink = this.sink!,
      decoder = this.decoder!;
    if (this.next === undefined)
      this.next =
        (await sink.getKeyPacket(t)) ?? (await sink.getFirstKeyPacket());
    while (
      this.next &&
      !this.closed &&
      this.frames.length + decoder.decodeQueueSize < 8
    ) {
      const packet = this.next;
      decoder.decode(packet.toEncodedVideoChunk());
      this.next = await sink.getNextPacket(packet);
      if (!this.next && !this.closed) await decoder.flush();
    }
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.decoder && this.decoder.state !== "closed") this.decoder.close();
    this.frames.splice(0).forEach((f) => f.close());
    this.input.dispose();
  }
}
