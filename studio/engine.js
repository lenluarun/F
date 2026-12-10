"use strict";
const TAU = Math.PI * 2;
function drawPreset(ctx, name, w, h, t) {
  ctx.save();
  ctx.scale(w / 640, h / 360);
  ctx.fillStyle = "#070713";
  ctx.fillRect(0, 0, 640, 360);
  if (name === "Helix" || name === "Tide") {
    const sea = name === "Tide";
    const baseAlpha = ctx.globalAlpha;
    const glow = ctx.createRadialGradient(350, 174, 8, 345, 160, 290);
    glow.addColorStop(0, sea ? "#122f3b" : "#28203a");
    glow.addColorStop(1, "#080914");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 640, 360);
    const ink = ctx.createLinearGradient(40, 0, 600, 0);
    ink.addColorStop(0, sea ? "#00efca" : "#5541fe");
    ink.addColorStop(0.5, sea ? "#419dec" : "#ea91ff");
    ink.addColorStop(1, sea ? "#09568e" : "#ff654d");
    ctx.strokeStyle = ink;
    for (let i = 0; i < 62; i++) {
      let f = i / 61,
        phase = t * 0.6 + f * (sea ? 2 : 4);
      ctx.lineWidth = i % 7 === 0 ? 1.7 : 0.65;
      ctx.globalAlpha = baseAlpha * (0.38 + 0.47 * Math.sin(f * Math.PI));
      ctx.beginPath();
      for (let x = -8; x <= 648; x += 5) {
        let p = x / 640;
        let y =
          180 +
          Math.sin(p * TAU * (sea ? 0.9 : 1.18) + phase) *
            ((sea ? 48 : 91) + 20 * Math.sin(t * 0.29 + p * 5)) +
          (f - 0.5) * 76 +
          Math.cos(p * 10 + phase * 1.7) * 20;
        if (x === -8) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (name === "Orbit") {
    ctx.translate(320, 180);
    for (let i = 0; i < 48; i++) {
      ctx.save();
      ctx.rotate(t * 0.12 + i * 0.037);
      ctx.strokeStyle =
        "hsl(" + (165 + i * 2.3) + ",82%," + (41 + (i % 18)) + "%)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 42 + i * 3.6, 25 + i * 0.91, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  } else if (name === "Lattice") {
    ctx.strokeStyle = "#4cccef";
    ctx.lineWidth = 1.15;
    for (let j = 0; j <= 23; j++) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        let x = i * 16,
          y = j * 17 - 13 + Math.sin(x * 0.014 + t + j * 0.21) * 17;
        if (!i) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = "#6756b0";
    for (let i = 0; i <= 40; i++) {
      ctx.beginPath();
      for (let j = 0; j <= 23; j++) {
        let x = i * 16,
          y = j * 17 - 13 + Math.sin(x * 0.014 + t + j * 0.21) * 17;
        if (!j) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (name === "Prism") {
    ctx.translate(320, 180);
    for (let i = 36; i > 0; i--) {
      let s = i * 8.2;
      ctx.save();
      ctx.rotate(t * 0.16 + i * 0.055);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.866, s * 0.5);
      ctx.lineTo(-s * 0.866, s * 0.5);
      ctx.closePath();
      ctx.strokeStyle = "hsl(" + ((240 + i * 3 + t * 8) % 360) + ",90%,68%)";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, 360);
    sky.addColorStop(0, "#140918");
    sky.addColorStop(1, "#732514");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 360);
    for (let i = 1; i < 165; i++) {
      const x = (i * 199.21 + Math.sin(i + t * 0.42) * 12) % 650,
        y = 364 - ((i * 73.41 + t * (13 + (i % 43))) % 372);
      ctx.fillStyle =
        "hsla(" + (8 + (i % 44)) + ",100%,65%," + (0.32 + (i % 8) * 0.08) + ")";
      ctx.beginPath();
      ctx.arc(x, y, 0.65 + (i % 5) * 0.65, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}
class Mixer {
  constructor(canvas, report) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.report = report;
    this.tracks = new Map();
    this.buffer = document.createElement("canvas");
    this.scratch = this.buffer.getContext("2d");
  }
  audio() {
    if (!this.ac) {
      this.ac = new AudioContext();
      this.bus = this.ac.createGain();
      this.bus.connect(this.ac.destination);
      this.analyser = this.ac.createAnalyser();
      this.analyser.fftSize = 512;
      this.samples = new Float32Array(512);
      this.bus.connect(this.analyser);
      this.audioFeed = this.ac.createMediaStreamDestination();
      this.bus.connect(this.audioFeed);
    }
    if (this.ac.state === "suspended") this.ac.resume().catch(() => {});
  }
  release(source) {
    if (!source) return;
    source.closed = true;
    if (source.capture) {
      for (const track of source.capture.getTracks()) track.stop();
      source.el.srcObject = null;
    }
    source.node?.disconnect();
    source.gain?.disconnect();
    if (source.el) {
      source.el.onerror = null;
      if (source.el instanceof HTMLMediaElement) {
        source.el.pause();
        source.el.removeAttribute("src");
        source.el.load();
      } else source.el.removeAttribute("src");
    }
  }
  stop(layer) {
    const tr = this.tracks.get(layer);
    if (tr) {
      this.release(tr.old);
      this.release(tr.now);
      this.tracks.delete(layer);
    }
  }
  clear() {
    for (const layer of [...this.tracks.keys()]) this.stop(layer);
  }
  launch(layer, clip, duration) {
    const now = performance.now(),
      source = { clip, phase: 0, updated: now, closed: false };
    const prev = this.tracks.get(layer);
    if (prev) {
      this.release(prev.old);
      if (!duration) this.release(prev.now);
    }
    this.tracks.set(layer, {
      now: source,
      old: duration ? prev?.now : null,
      start: now,
      duration: duration * 1000,
      paused: false,
    });
    if (clip.kind === "generator") return;
    if (clip.kind === "camera") {
      this.camera(source, layer);
      return;
    }
    const el =
      clip.kind === "image" ? new Image() : document.createElement(clip.kind);
    source.el = el;
    el.crossOrigin = "anonymous";
    el.onerror = () => {
      if (!source.closed)
        this.report(
          "Could not open " +
            clip.name +
            ". Check the file location and codec.",
          true,
        );
    };
    if (el instanceof HTMLMediaElement) {
      this.audio();
      source.node = this.ac.createMediaElementSource(el);
      source.gain = this.ac.createGain();
      source.gain.gain.value = 0;
      source.node.connect(source.gain);
      source.gain.connect(this.bus);
      el.loop = layer.loop;
      el.playbackRate = layer.speed;
      el.preload = "auto";
    }
    if (el instanceof HTMLMediaElement && clip.inPoint > 0)
      el.addEventListener(
        "loadedmetadata",
        () => {
          if (clip.inPoint < el.duration) el.currentTime = clip.inPoint;
        },
        { once: true },
      );
    el.src = "stage-media://" + clip.id + "/";
    if (el instanceof HTMLMediaElement)
      el.play().catch((err) => {
        if (!source.closed && err.name !== "AbortError")
          this.report(clip.name + " · " + err.message, true);
      });
  }
  async camera(source, layer) {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    source.el = v;
    try {
      const constraints = source.clip.device
        ? { deviceId: { exact: source.clip.device } }
        : true;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: constraints,
        audio: false,
      });
      if (source.closed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      source.capture = stream;
      v.srcObject = stream;
      if (!this.tracks.get(layer)?.paused) await v.play();
    } catch (e) {
      if (!source.closed)
        this.report("Video input unavailable · " + e.message, true);
    }
  }
  pause(layer) {
    const tr = this.tracks.get(layer);
    if (!tr) return;
    tr.paused = !tr.paused;
    for (const s of [tr.old, tr.now])
      if (s?.el instanceof HTMLMediaElement) {
        if (tr.paused) s.el.pause();
        else s.el.play().catch((err) => this.report(err.message, true));
      }
  }
  media(layer) {
    return this.tracks.get(layer)?.now?.el;
  }
  source(ctx, source, l, w, h, clock, paused, gain) {
    if (!source) return;
    const dt = Math.max(0, clock - source.updated) * 0.001;
    source.updated = clock;
    if (!paused) source.phase += dt * l.speed;
    const el = source.el;
    if (el instanceof HTMLMediaElement && source.clip.kind !== "camera") {
      const start = source.clip.inPoint || 0,
        end = source.clip.outPoint;
      el.loop = l.loop && !start && !end;
      if (
        !paused &&
        Number.isFinite(el.duration) &&
        (start || end) &&
        !el.seeking
      ) {
        const limit = Math.min(end ?? el.duration, el.duration);
        if (el.currentTime >= limit || el.ended) {
          if (l.loop && start < limit) {
            el.currentTime = start;
            if (el.paused)
              el.play().catch((e) => {
                if (!source.closed) this.report(e.message, true);
              });
          } else if (!el.paused) {
            el.pause();
            el.currentTime = limit;
          }
        } else if (el.currentTime < start && start < limit) {
          el.currentTime = start;
        }
      }
      if (el.playbackRate !== l.speed) el.playbackRate = l.speed;
      source.gain.gain.setTargetAtTime(
        l.muted ? 0 : l.volume * gain,
        this.ac.currentTime,
        0.012,
      );
    }
    if (source.clip.kind === "generator") {
      drawPreset(ctx, source.clip.name, w, h, source.phase);
      return;
    }
    if (
      !el ||
      source.clip.kind === "audio" ||
      (el instanceof HTMLMediaElement ? el.readyState < 2 : !el.complete)
    )
      return;
    const sw = el.videoWidth || el.naturalWidth,
      sh = el.videoHeight || el.naturalHeight;
    if (!sw || !sh) return;
    const scale =
      l.fit === "contain" ? Math.min(w / sw, h / sh) : Math.max(w / sw, h / sh);
    let dw = l.fit === "stretch" ? w : sw * scale,
      dh = l.fit === "stretch" ? h : sh * scale;
    ctx.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }
  frame(show, black, clock) {
    const c = this.canvas,
      w = show.width,
      h = (w * 9) / 16;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    if (this.buffer.width !== w || this.buffer.height !== h) {
      this.buffer.width = w;
      this.buffer.height = h;
    }
    const ctx = this.ctx;
    this.level = 0;
    if (this.analyser) {
      this.analyser.getFloatTimeDomainData(this.samples);
      let square = 0;
      for (const sample of this.samples) square += sample * sample;
      this.level = Math.min(1, Math.sqrt(square / this.samples.length) * 3);
    }
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    if (this.bus)
      this.bus.gain.setTargetAtTime(
        black ? 0 : show.master,
        this.ac.currentTime,
        0.015,
      );
    for (const l of show.layers) {
      const tr = this.tracks.get(l);
      if (!tr) continue;
      const weight =
        l.side === "A" ? 1 - show.cross : l.side === "B" ? show.cross : 1;
      const pct = tr.duration
        ? Math.min(1, (clock - tr.start) / tr.duration)
        : 1;
      if (pct >= 1 && tr.old) {
        this.release(tr.old);
        tr.old = null;
      }
      const sc = this.scratch;
      sc.clearRect(0, 0, w, h);
      // Add the premultiplied contributions so transparent media also crossfades.
      sc.save();
      if (tr.old) {
        sc.globalAlpha = 1 - pct;
        this.source(sc, tr.old, l, w, h, clock, tr.paused, (1 - pct) * weight);
        sc.globalCompositeOperation = "lighter";
      }
      sc.globalAlpha = pct;
      this.source(sc, tr.now, l, w, h, clock, tr.paused, pct * weight);
      sc.restore();
      if (black || l.opacity === 0) continue;
      ctx.save();
      ctx.globalAlpha = l.opacity * weight;
      ctx.globalCompositeOperation = l.blend;
      if (
        l.hue ||
        l.saturation !== 1 ||
        l.brightness !== 1 ||
        l.contrast !== 1 ||
        l.blur
      )
        ctx.filter =
          "hue-rotate(" +
          l.hue +
          "deg) saturate(" +
          l.saturation +
          ") brightness(" +
          l.brightness +
          ") contrast(" +
          l.contrast +
          ") blur(" +
          l.blur +
          "px)";
      ctx.translate(w * (0.5 + l.panX), h * (0.5 + l.panY));
      ctx.rotate((l.rotate * Math.PI) / 180);
      const z = l.zoom * (1 + this.level * l.react);
      ctx.scale(z, z);
      ctx.drawImage(this.buffer, -w / 2, -h / 2);
      ctx.restore();
    }
    if (!black && show.master < 1) {
      ctx.fillStyle = "rgba(0,0,0," + (1 - show.master) + ")";
      ctx.fillRect(0, 0, w, h);
    }
  }
}
