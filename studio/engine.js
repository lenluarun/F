"use strict";
const TAU = Math.PI * 2;
function drawPreset(ctx, name, w, h, t) {
  if (name === "Blank") {
    ctx.clearRect(0, 0, w, h);
    return;
  }
  ctx.save();
  ctx.scale(w / 640, h / 360);
  ctx.fillStyle = "#070713";
  ctx.fillRect(0, 0, 640, 360);
  if (patterns.has(name)) drawPattern(ctx, patterns.get(name), t);
  else if (name === "Timecode") {
    const left = 3599 - Math.floor(t % 3600),
      label =
        String(Math.floor(left / 60)).padStart(2, "0") +
        ":" +
        String(left % 60).padStart(2, "0");
    const halo = ctx.createRadialGradient(320, 169, 3, 320, 160, 310);
    halo.addColorStop(0, "#371242");
    halo.addColorStop(0.53, "#170e30");
    halo.addColorStop(1, "#05050d");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 640, 360);
    ctx.strokeStyle = "#602e77";
    ctx.lineWidth = 1;
    for (let x = -600; x < 1300; x += 72) {
      ctx.beginPath();
      ctx.moveTo(320 + (x - 320) * 0.04, 202);
      ctx.lineTo(x, 360);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const y = 202 + i * i * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(640, y);
      ctx.stroke();
    }
    const masks = [0x3f, 6, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 7, 0x7f, 0x6f];
    const segments = [
      [8, 0, 70, 0],
      [76, 7, 76, 50],
      [76, 63, 76, 106],
      [8, 113, 70, 113],
      [2, 63, 2, 106],
      [2, 7, 2, 50],
      [8, 56, 70, 56],
    ];
    function digits() {
      let x = 0;
      for (const char of label) {
        const grad = ctx.createLinearGradient(0, 0, 0, 116);
        grad.addColorStop(0, "#ffd0f9");
        grad.addColorStop(0.5, "#ff6fd7");
        grad.addColorStop(1, "#83d9ff");
        ctx.strokeStyle = grad;
        ctx.fillStyle = "#ffd0ff";
        ctx.shadowColor = "#ff39ca";
        ctx.shadowBlur = 13;
        ctx.lineCap = "round";
        ctx.lineWidth = 6;
        if (char === ":") {
          ctx.fillRect(x + 4, 34, 5, 6);
          ctx.fillRect(x + 4, 77, 5, 6);
          x += 26;
          continue;
        }
        for (let j = 0; j < 7; j++)
          if (masks[Number(char)] & (1 << j)) {
            const [a, b, c, d] = segments[j];
            ctx.beginPath();
            ctx.moveTo(x + a, b);
            ctx.lineTo(x + c, d);
            ctx.stroke();
          }
        x += 95;
      }
    }
    ctx.save();
    ctx.translate(125, 91);
    digits();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= 0.12;
    ctx.translate(125, 271);
    ctx.scale(1, -0.47);
    digits();
    ctx.restore();
  } else if (name === "Starfield" || name === "Chromatic rings") {
    ctx.translate(320, 180);
    for (let i = 0; i < 110; i++) {
      const a = i * 2.39996 + t * 0.1,
        rad = (i * 11 + t * (name === "Starfield" ? 22 : 6)) % 370;
      ctx.strokeStyle =
        "hsla(" + ((i * 2 + 198) % 360) + ",95%,70%," + (0.2 + rad / 600) + ")";
      ctx.beginPath();
      if (name === "Starfield") {
        ctx.moveTo(Math.cos(a) * rad * 0.75, Math.sin(a) * rad * 0.75);
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      } else ctx.ellipse(0, 0, rad, rad * 0.63, a * 0.06, a, a + 2.2);
      ctx.stroke();
    }
  } else if (name === "Helix" || name === "Tide") {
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
function simpleLayer(l, clip, group) {
  const p = clip.params;
  return (
    Object.hasOwn(stockModes, p?.blend || l.blend) &&
    (!p?.look || p.look === "Off") &&
    l.effect.look === "Off" &&
    (!group?.look || group.look === "Off") &&
    !clip.chain?.length &&
    !l.chain?.length &&
    !group?.chain?.length &&
    !l.hue &&
    l.saturation === 1 &&
    l.brightness === 1 &&
    l.contrast === 1 &&
    !l.blur
  );
}

// A stack of full-frame, untransformed sources can be blended before
// enlarging it. Never sample below the largest source or resize the output.
function stackWidth(show, tracks, solo) {
  const full = show.width;
  let widest = 0,
    count = 0;
  for (const l of show.layers) {
    const tr = tracks.get(l);
    if (!tr || l.videoMute || l.bypass || (solo && !l.solo)) continue;
    const clip = tr.now.clip,
      p = clip.params;
    if (
      l.mod.wave !== "Off" ||
      clip.filters ||
      l.react ||
      l.panX ||
      l.panY ||
      l.rotate ||
      l.zoom !== 1 ||
      p?.panX ||
      p?.panY ||
      p?.rotate ||
      (p?.zoom ?? 1) !== 1 ||
      !simpleLayer(l, clip, show.groups[l.group - 1])
    )
      return full;
    for (const source of [tr.old, tr.now]) {
      if (!source || source.clip.stripVideo || source.clip.kind === "audio")
        continue;
      count++;
      if (source.clip.kind === "generator") widest = Math.max(widest, 640);
      else {
        const el = source.el;
        const sw = el.videoWidth || el.naturalWidth,
          sh = el.videoHeight || el.naturalHeight;
        if (
          !sw ||
          sw >= full ||
          sw * 9 !== sh * 16 ||
          (source.clip.params?.fit || l.fit) === "original"
        )
          return full;
        widest = Math.max(widest, sw);
      }
    }
  }
  return count > 1 ? Math.min(full, widest) : full;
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
      this.ac = audioContext();
      this.bus = this.ac.createGain();
      this.pan = this.ac.createStereoPanner();
      this.pan.connect(this.bus);
      this.delay = this.ac.createDelay(0.5);
      this.bus.connect(this.delay).connect(this.ac.destination);
      routeMaster().catch((e) => this.report(e.message, true));
      this.ac.audioWorklet
        .addModule("meter-worklet.js")
        .then(() => {
          this.meterNode = new AudioWorkletNode(this.ac, "stageworks-meter", {
            numberOfOutputs: 0,
            channelCount: 2,
            channelCountMode: "explicit",
          });
          this.meterNode.port.onmessage = (e) => {
            this.stereo = e.data;
            window.dispatchEvent(
              new CustomEvent("studio-meter", { detail: e.data }),
            );
          };
          this.bus.connect(this.meterNode);
        })
        .catch((e) =>
          this.report("Stereo meter unavailable · " + e.message, true),
        );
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
    source.frames?.close();
    source.held?.close();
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
      launched: now,
      awaitingFrame: !!(prev && duration && clip.kind !== "generator"),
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
      source.gain.connect(this.pan);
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
    if (clip.kind === "video" && this.openFrames)
      source.frames = this.openFrames(el.src);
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
  source(ctx, source, l, w, h, clock, paused, gain, skip = false) {
    if (!source) return;
    const dt = Math.max(0, clock - source.updated) * 0.001;
    source.updated = clock;
    const p = source.clip.params || {},
      speed = bounded(
        l.speed * (p.speed ?? 1) * (this.showSpeed || 1),
        0.0625,
        16,
        1,
      ),
      loop = p.loop ?? l.loop;
    const rate =
      p.sync && Number.isFinite(source.el?.duration)
        ? bounded(
            (((source.clip.outPoint ?? source.el.duration) -
              (source.clip.inPoint || 0)) *
              this.bpm) /
              (60 * p.sync),
            0.0625,
            16,
            1,
          )
        : speed;
    if (!paused) source.phase += dt * rate;
    const el = source.el;
    if (el instanceof HTMLMediaElement && source.clip.kind !== "camera") {
      const start = source.clip.inPoint || 0,
        end = source.clip.outPoint;
      // Keep the last presented picture across asynchronous trim and reverse seeks.
      if (
        el instanceof HTMLVideoElement &&
        el.readyState >= 2 &&
        !el.seeking &&
        source.heldTime !== el.currentTime &&
        (start || end || (p.direction && p.direction !== "Forward")) &&
        typeof VideoFrame !== "undefined"
      ) {
        try {
          const frame = new VideoFrame(el);
          source.held?.close();
          source.held = frame;
          source.heldTime = el.currentTime;
        } catch {
          /* Media may be between frames during a seek. */
        }
      }
      const manual =
        source.clip.kind === "video" &&
        p.direction &&
        p.direction !== "Forward" &&
        Number.isFinite(el.duration);
      if (manual) {
        const length = Math.max(
          0.01,
          Math.min(end ?? el.duration, el.duration) - start,
        );
        if (!el.paused) el.pause();
        const pos = loop ? source.phase : Math.min(length, source.phase);
        const u = pos / length,
          frac = u % 1;
        let offset =
          p.direction === "Reverse"
            ? loop
              ? 1 - frac
              : 1 - u
            : 1 - Math.abs(1 - (u % 2));
        if (p.direction === "Random") {
          const step = Math.floor((pos * this.bpm) / 60);
          if (step !== source.step) {
            source.step = step;
            source.random = Math.random();
          }
          offset = source.random;
        }
        const at = start + offset * length;
        if (!el.seeking && Math.abs(el.currentTime - at) > 0.012)
          el.currentTime = at;
      } else {
        if (source.manual && !paused) el.play().catch(() => {});
        const repeat = loop && !start && !end;
        if (el.loop !== repeat) el.loop = repeat;
        if (
          !paused &&
          Number.isFinite(el.duration) &&
          (start || end) &&
          !el.seeking
        ) {
          const limit = Math.min(end ?? el.duration, el.duration);
          if (el.currentTime >= limit || el.ended) {
            if (loop && start < limit) {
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
        if (el.playbackRate !== rate) el.playbackRate = rate;
      }
      source.manual = manual;
      const volume = l.muted || source.clip.stripAudio ? 0 : l.volume * gain;
      if (source.volume !== volume) {
        source.gain.gain.setTargetAtTime(volume, this.ac.currentTime, 0.012);
        source.volume = volume;
      }
    }
    if (skip || source.clip.stripVideo) return;
    if (source.clip.kind === "generator") {
      source.surface ??= new OffscreenCanvas(640, 360);
      const stamp =
        source.clip.name === "Timecode"
          ? Math.floor(source.phase)
          : source.phase;
      if (stamp !== source.stamp) {
        drawPreset(
          source.surface.getContext("2d"),
          source.clip.name,
          640,
          360,
          source.phase,
        );
        source.stamp = stamp;
      }
      ctx.drawImage(source.surface, 0, 0, w, h);
      return;
    }
    if (
      !el ||
      source.clip.kind === "audio" ||
      (el instanceof HTMLMediaElement
        ? el.readyState < 2 && !source.held
        : !el.complete)
    )
      return;
    const sw = el.videoWidth || el.naturalWidth,
      sh = el.videoHeight || el.naturalHeight;
    if (!sw || !sh) return;
    const fit = p.fit || l.fit;
    const scale =
      fit === "original"
        ? 1
        : fit === "contain"
          ? Math.min(w / sw, h / sh)
          : Math.max(w / sw, h / sh);
    let dw = fit === "stretch" ? w : sw * scale,
      dh = fit === "stretch" ? h : sh * scale;
    const decoded = source.frames?.current(el.currentTime);
    ctx.drawImage(
      decoded || (el.readyState < 2 ? source.held : el),
      (w - dw) / 2,
      (h - dh) / 2,
      dw,
      dh,
    );
  }
  frame(show, black, clock) {
    const c = this.canvas;
    if (c.width !== show.width || c.height !== (show.width * 9) / 16) {
      c.width = show.width;
      c.height = (show.width * 9) / 16;
    }
    this.bpm = show.bpm;
    this.showSpeed = show.speed;
    if (this.pan && this.lastPan !== show.pan) {
      this.pan.pan.setTargetAtTime(show.pan, this.ac.currentTime, 0.02);
      this.lastPan = show.pan;
    }
    const solo = show.layers.some((l) => l.solo);
    const gpu =
      this.gpu?.ready &&
      !show.layers.some(
        (l) =>
          this.tracks.has(l) &&
          (l.active < 0 ||
            l.clips[l.active]?.filters ||
            !Object.hasOwn(
              stockModes,
              l.clips[l.active]?.params?.blend || l.blend,
            ) ||
            l.chain?.length ||
            l.clips[l.active]?.chain?.length ||
            l.clips[l.active]?.params?.fit ||
            l.clips[l.active]?.stripVideo ||
            l.mod.wave !== "Off" ||
            l.group ||
            l.effect.look !== "Off" ||
            (l.clips[l.active]?.params?.look &&
              l.clips[l.active].params.look !== "Off") ||
            l.blend.startsWith("color-") ||
            l.clips[l.active]?.params?.blend?.startsWith("color-") ||
            l.hue ||
            l.saturation !== 1 ||
            l.brightness !== 1 ||
            l.contrast !== 1 ||
            l.blur ||
            l.react),
      );
    const w = gpu || black ? c.width : stackWidth(show, this.tracks, solo),
      h = (w * 9) / 16;
    let ctx = this.ctx;
    if (w !== c.width) {
      this.stack ??= document
        .createElement("canvas")
        .getContext("2d", { alpha: false });
      ctx = this.stack;
      if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
        ctx.canvas.width = w;
        ctx.canvas.height = h;
      }
    }
    if (gpu) this.gpu.begin(w, h);
    this.level = 0;
    if (this.analyser) {
      this.analyser.getFloatTimeDomainData(this.samples);
      let square = 0;
      for (const sample of this.samples) square += sample * sample;
      this.level = Math.min(1, Math.sqrt(square / this.samples.length) * 3);
    }
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    const masterVolume = black ? 0 : show.volume;
    if (this.bus && this.lastVolume !== masterVolume) {
      this.bus.gain.setTargetAtTime(masterVolume, this.ac.currentTime, 0.015);
      this.lastVolume = masterVolume;
    }
    for (const original of show.layers) {
      const tr = this.tracks.get(original);
      if (!tr) continue;
      let l = modulate(original, clock, show, this);
      const f = tr.now.clip.filters;
      if (f)
        l = {
          ...l,
          hue: l.hue + (f.hue || 0),
          saturation: l.saturation * (f.saturation ?? 1),
          brightness: l.brightness * (f.brightness ?? 1),
          contrast: l.contrast * (f.contrast ?? 1),
          blur: l.blur + (f.blur || 0),
          react: l.react + (f.react || 0),
        };
      const group = show.groups[l.group - 1];
      const hidden = l.bypass || (solo && !l.solo);
      const weight = hidden
        ? 0
        : l.side === "A"
          ? 1 - show.cross
          : l.side === "B"
            ? show.cross
            : 1;
      // Only gate the initial hand-off. Reverse playback seeks again every frame.
      const el = tr.now.el;
      if (tr.awaitingFrame) {
        const waiting =
          el instanceof HTMLMediaElement
            ? el.readyState < 2 || el.seeking
            : !el?.complete;
        if (waiting && !el?.error && clock - tr.launched < 2000)
          tr.start = clock;
        else tr.awaitingFrame = false;
      }
      const pct = tr.duration
        ? Math.min(1, (clock - tr.start) / tr.duration)
        : 1;
      if (pct >= 1 && tr.old) {
        this.release(tr.old);
        tr.old = null;
      }
      if (
        tr.now.clip.transport === "Autopilot" &&
        !tr.paused &&
        l.active >= 0 &&
        (el?.ended ||
          (el?.currentTime >= tr.now.clip.outPoint &&
            tr.now.clip.outPoint != null) ||
          (!el && tr.now.phase >= 4))
      ) {
        const base = Math.floor(l.active / COLUMNS) * COLUMNS;
        for (let j = 1; j < COLUMNS; j++) {
          const next = base + ((l.active + j) % COLUMNS);
          if (l.clips[next]) {
            queueMicrotask(() => {
              if (this.tracks.get(original) === tr) {
                start(original, next);
                deck();
              }
            });
            break;
          }
        }
      }
      const p = tr.now.clip.params || {},
        blend = p.blend || l.blend;
      const panX = l.panX + (p.panX || 0),
        panY = l.panY + (p.panY || 0),
        angle = l.rotate + (p.rotate || 0),
        zoom = l.zoom * (p.zoom || 1);
      const amount = l.opacity * weight * (group?.opacity ?? 1);
      if (
        black ||
        !amount ||
        l.videoMute ||
        (!tr.old && (tr.now.clip.kind === "audio" || tr.now.clip.stripVideo))
      ) {
        // Transport and audio must keep running even if the picture is hidden.
        if (tr.old)
          this.source(
            null,
            tr.old,
            l,
            w,
            h,
            clock,
            tr.paused,
            (1 - pct) * weight,
            true,
          );
        this.source(
          null,
          tr.now,
          l,
          w,
          h,
          clock,
          tr.paused,
          pct * weight,
          true,
        );
        continue;
      }
      const z = zoom * (1 + this.level * l.react);
      if (!gpu && !tr.old && pct === 1 && simpleLayer(l, tr.now.clip, group)) {
        ctx.save();
        try {
          ctx.globalAlpha = amount;
          ctx.globalCompositeOperation = blend;
          if (panX || panY || angle || z !== 1) {
            ctx.translate(w * (0.5 + panX), h * (0.5 + panY));
            ctx.rotate((angle * Math.PI) / 180);
            ctx.scale(z, z);
            ctx.translate(-w / 2, -h / 2);
            ctx.beginPath();
            ctx.rect(0, 0, w, h);
            ctx.clip();
          }
          this.source(ctx, tr.now, l, w, h, clock, tr.paused, weight);
        } finally {
          ctx.restore();
        }
        continue;
      }
      const direct =
        gpu &&
        !tr.old &&
        pct === 1 &&
        el instanceof HTMLVideoElement &&
        el.readyState >= 2 &&
        (l.fit === "stretch" ||
          Math.abs(el.videoWidth / el.videoHeight - w / h) < 0.001);
      if (!direct && (this.buffer.width !== w || this.buffer.height !== h)) {
        this.buffer.width = w;
        this.buffer.height = h;
      }
      const sc = this.scratch;
      if (!direct) sc.clearRect(0, 0, w, h);
      // Add the premultiplied contributions so transparent media also crossfades.
      sc.save();
      if (tr.old) {
        sc.globalAlpha = 1 - pct;
        this.source(sc, tr.old, l, w, h, clock, tr.paused, (1 - pct) * weight);
        sc.globalCompositeOperation = "lighter";
      }
      sc.globalAlpha = pct;
      this.source(sc, tr.now, l, w, h, clock, tr.paused, pct * weight, direct);
      sc.restore();
      if (gpu) {
        this.gpu.layer(
          direct ? tr.now.frames?.current(el.currentTime) || el : this.buffer,
          { opacity: l.opacity * weight, blend, panX, panY, angle, zoom },
          w,
          h,
        );
        continue;
      }
      ctx.save();
      applyLook(sc, p, clock);
      for (const node of tr.now.clip.chain || []) applyLook(sc, node, clock);
      applyLook(sc, l.effect, clock);
      for (const node of l.chain || []) applyLook(sc, node, clock);
      applyLook(sc, group, clock);
      for (const node of group?.chain || []) applyLook(sc, node, clock);
      const special = !Object.hasOwn(stockModes, blend);
      let draw = ctx;
      if (special) {
        this.transformed ??= document.createElement("canvas").getContext("2d");
        draw = this.transformed;
        if (draw.canvas.width !== w || draw.canvas.height !== h) {
          draw.canvas.width = w;
          draw.canvas.height = h;
        }
        draw.clearRect(0, 0, w, h);
        draw.save();
      }
      draw.globalAlpha = special ? 1 : amount;
      draw.globalCompositeOperation = special ? "source-over" : blend;
      if (
        l.hue ||
        l.saturation !== 1 ||
        l.brightness !== 1 ||
        l.contrast !== 1 ||
        l.blur
      )
        draw.filter =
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
      draw.translate(w * (0.5 + panX), h * (0.5 + panY));
      draw.rotate((angle * Math.PI) / 180);
      draw.scale(z, z);
      draw.drawImage(this.buffer, -w / 2, -h / 2);
      if (special) {
        draw.restore();
        customLayer(ctx, draw.canvas, blend, amount, clock);
      }
      ctx.restore();
    }
    if (gpu) {
      this.gpu.finish();
      ctx.drawImage(this.gpu.canvas, 0, 0);
    }
    if (ctx !== this.ctx) {
      this.ctx.drawImage(ctx.canvas, 0, 0, c.width, c.height);
      ctx = this.ctx;
    }
    if (!black) applyLook(ctx, show.effect, clock);
    if (!black) for (const node of show.chain) applyLook(ctx, node, clock);
    if (!black) alignment(ctx, show.map, clock, c.width, c.height);
    this.backend = gpu ? "WebGPU" : "Canvas 2D";
    if (!black && show.master < 1) {
      ctx.fillStyle = "rgba(0,0,0," + (1 - show.master) + ")";
      ctx.fillRect(0, 0, c.width, c.height);
    }
  }
}
