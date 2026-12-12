"use strict";
const $ = (id) => document.getElementById(id);
const say = (message, warn = false) => {
  $("status").textContent = message;
  $("status").classList.toggle("warn", warn);
};
const act = (id, fn) =>
  $(id).addEventListener("click", async () => {
    try {
      await fn();
    } catch (err) {
      say(err.message, true);
    }
  });
let cameraEnabled = false;
const mixer = new Mixer($("program"), say);
const pending = new Map(),
  taps = [];
let show,
  li = 0,
  si = 0,
  black = false,
  dirty = false,
  title = "Untitled show",
  epoch = performance.now(),
  out = null,
  stream = null,
  rec = null,
  savingCapture = false,
  osc = false,
  midi = null;
const layer = () => show.layers[li];
const slot = (i = si) => show.bank * COLUMNS + i;
const clockLabel = (s) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
let lastDirtyState;
function mark(value = true) {
  dirty = value;
  window.dispatchEvent(new Event("studio-update"));
  const recording = !!rec || savingCapture;
  const state = Number(dirty) + 2 * Number(recording);
  if (lastDirtyState === state) return;
  lastDirtyState = state;
  window.stage.dirty(dirty, recording).catch((e) => {
    lastDirtyState = undefined;
    say(e.message, true);
  });
}
function el(type, name, content) {
  const node = document.createElement(type);
  if (name) node.className = name;
  if (content !== undefined) node.textContent = content;
  return node;
}
function option(value, label) {
  return new Option(label, value);
}
function button(name, fn, cls) {
  const b = el("button", cls, name);
  b.onclick = fn;
  return b;
}
function cancel(l) {
  clearTimeout(pending.get(l));
  pending.delete(l);
}
function start(l, i) {
  cancel(l);
  if (!l.clips[i]) return;
  if (l.clips[i].kind === "camera" && !cameraEnabled) {
    say("Open Live input and start the video device for this session.", true);
    return;
  }
  const clip = l.clips[i];
  const target =
    clip.target === "Free Layer"
      ? show.layers.find((x) => !mixer.tracks.has(x))
      : clip.target === "Active Layer"
        ? studio.launchTarget || layer()
        : l;
  if (!target) return say("No free layer", true);
  target.active = target === l ? i : -1;
  mixer.launch(target, clip, show.fade);
}
function cue(entries, column = false) {
  const now = performance.now();
  for (const [l, i] of entries) {
    const c = l.clips[i];
    if (!c) continue;
    const resolve = (k, def) =>
      c[k] ??
      show.columnRules[i]?.[k] ??
      l[k] ??
      show.groups[l.group - 1]?.[k] ??
      def;
    if (column && resolve("ignore", false)) continue;
    cancel(l);
    const beats = resolve("snap", show.quant);
    if (!beats) {
      start(l, i);
      continue;
    }
    const span = (60000 / show.bpm) * beats,
      delay = span - ((now - epoch) % span);
    pending.set(
      l,
      setTimeout(() => {
        start(l, i);
        mark();
        inspector();
      }, delay),
    );
  }
  if (pending.size) say("Queued for beat snap");
  mark();
  inspector();
}
function stop(l) {
  cancel(l);
  mixer.stop(l);
  l.active = -1;
  mark();
  deck();
  inspector();
}
function launchColumn(i) {
  if (i >= 0 && i < COLUMNS) {
    cue(
      show.layers.map((l) => [l, slot(i)]),
      true,
    );
  }
}
function deck() {
  window.dispatchEvent(new Event("studio-update"));
}
function inspector() {
  $("layerUp").disabled = li === show.layers.length - 1;
  $("layerDown").disabled = li === 0;
  $("pause").disabled = !mixer.tracks.has(layer());
  deck();
}
function showUI() {
  bankMenu();
  $("resolution").value = show.width;
  $("frameRate").value = show.frameRate;
  inspector();
}
function install(data, name) {
  for (const l of pending.keys()) cancel(l);
  const restored = normalize(data);
  mixer.clear();
  show = restored;
  title = name;
  li = 0;
  si = 0;
  black = false;
  epoch = performance.now();
  taps.length = 0;
  for (const l of show.layers)
    if (l.active >= 0) {
      if (l.clips[l.active].kind === "camera") l.active = -1;
      else mixer.launch(l, l.clips[l.active], 0);
    }
  mark(false);
  showUI();
  cornerFields();
  mapOutput();
}
act("pause", () => {
  mixer.pause(layer());
  inspector();
});
act("reset", () => {
  const l = layer();
  for (const [k, v] of Object.entries(FX)) l[k] = v[2];
  l.blend = "source-over";
  l.fit = "cover";
  l.loop = true;
  l.muted = false;
  inspector();
  mark();
});
act("add", () => {
  if (show.layers.length >= 8) return;
  show.layers.push(baseLayer(show.layers.length + 1, show.banks.length));
  li = show.layers.length - 1;
  si = 0;
  deck();
  inspector();
  mark();
});
act("remove", () => {
  if (
    show.layers.length <= 1 ||
    !confirm("Remove " + layer().name + " and its clip assignments?")
  )
    return;
  cancel(layer());
  mixer.stop(layer());
  show.layers.splice(li, 1);
  li = Math.min(li, show.layers.length - 1);
  deck();
  inspector();
  mark();
});
act("clearClip", () => {
  const l = layer();
  cancel(l);
  if (slot() === l.active) stop(l);
  l.clips[slot()] = null;
  mark();
  deck();
  inspector();
});
act("import", async () => {
  const clips = await stage.pick();
  if (!clips.length) return;
  const l = layer();
  const slots = [
    slot(),
    ...Array.from({ length: COLUMNS - 1 }, (_, i) =>
      slot((si + i + 1) % COLUMNS),
    ).filter((i) => !l.clips[i]),
  ];
  if (clips.length > slots.length) {
    say(
      "Import needs " +
        clips.length +
        " slots. This layer has " +
        slots.length +
        " available from the selection.",
      true,
    );
    return;
  }
  cancel(l);
  clips.forEach((clip, j) => (l.clips[slots[j]] = clip));
  start(l, slot());
  mark();
  deck();
  inspector();
  say(
    "Loaded " +
      clips.length +
      " media clip" +
      (clips.length === 1 ? "" : "s") +
      ".",
  );
});
function replaceOK() {
  if (rec || savingCapture) {
    say("Finish the recording before switching shows.", true);
    return false;
  }
  return !dirty || confirm("Discard unsaved changes to this show?");
}
act("newShow", () => {
  if (replaceOK()) {
    const clean = demo();
    clean.layers = [baseLayer(1)];
    install(clean, "Untitled show");
    say("New show ready.");
  }
});
act("open", async () => {
  if (!replaceOK()) return;
  const result = await stage.load();
  if (result) {
    install(result.show, result.name);
    say("Show opened.");
  }
});
for (const [id, collect] of [
  ["save", false],
  ["collect", true],
])
  act(id, async () => {
    const state = JSON.stringify(show);
    const result = await stage.save(JSON.parse(state), collect);
    if (result) {
      title = result;
      mark(JSON.stringify(show) !== state);
      say(collect ? "Show and media collected." : "Show saved.");
    }
  });
function master(v) {
  show.master = bounded(v, 0, 1, 1);
  mark();
}
function blackout(v) {
  window.dispatchEvent(new Event("studio-update"));
  black = v;
  inspector();
}
act("blackout", () => blackout(!black));
function tempo(v) {
  show.bpm = bounded(v, 20, 500, 120);
  epoch = performance.now();
  mark();
}
act("tap", () => {
  const t = performance.now();
  if (t - taps.at(-1) > 2000) taps.length = 0;
  taps.push(t);
  if (taps.length > 5) taps.shift();
  if (taps.length >= 2)
    tempo(Math.round((60000 * (taps.length - 1)) / (t - taps[0])));
});
// Retain fractional refresh intervals (e.g. 24 fps on 60 Hz). When late,
// drop elapsed slots instead of issuing a burst of catch-up frames.
let nextFrame = 0,
  lastAnimation = 0,
  frameRate = 0;
function tick(t) {
  const interval = 1000 / show.frameRate;
  if (frameRate !== show.frameRate) {
    frameRate = show.frameRate;
    nextFrame = t;
  }
  if (t + 0.8 < nextFrame) return;
  nextFrame += (1 + Math.floor((t + 0.8 - nextFrame) / interval)) * interval;
  try {
    mixer.frame(show, black, performance.now());
    mixer.frames = (mixer.frames || 0) + 1;
  } catch (err) {
    if (mixer.gpu?.ready) {
      mixer.gpu.ready = false;
      say("Switched to Canvas 2D · " + err.message, true);
    } else say(err.message, true);
  }
}
function drawFrame(t) {
  requestAnimationFrame(drawFrame);
  lastAnimation = performance.now();
  if (!document.hidden) tick(t);
}
// Keep feeding projectors and recorders if the desk stops receiving rAF.
function backgroundFrame() {
  const now = performance.now();
  const background = document.hidden || now - lastAnimation > 50;
  if (background) tick(now);
  setTimeout(
    backgroundFrame,
    background ? Math.max(4, nextFrame - performance.now()) : 32,
  );
}
document.addEventListener("visibilitychange", () => {
  nextFrame = performance.now();
});
// The mixer already paces the program at show.frameRate. A second capture
// timer can miss alternating frames when a draw lands just before its tick.
function captureProgram() {
  return mixer.canvas.captureStream();
}
function bankMenu() {
  const base = $("banks");
  base.replaceChildren();
  show.banks.forEach((name, i) => base.add(option(i, name)));
  base.value = show.bank;
  $("addBank").disabled = show.banks.length === 16;
  $("removeBank").disabled = show.banks.length === 1;
}
$("banks").onchange = () => {
  show.bank = Number($("banks").value);
  si = 0;
  mark();
  deck();
};
act("addBank", () => {
  if (show.banks.length >= 16) return;
  show.columnRules.push(...Array.from({ length: COLUMNS }, () => rules()));
  show.banks.push("Deck " + (show.banks.length + 1));
  for (const l of show.layers)
    l.clips.push(
      ...l.clips.slice(0, COLUMNS).map((c) => (c?.persistent ? c : null)),
    );
  show.bank = show.banks.length - 1;
  si = 0;
  bankMenu();
  deck();
  mark();
});
act("renameBank", () => {
  $("bankName").value = show.banks[show.bank];
  $("rename").returnValue = "";
  $("rename").showModal();
  $("bankName").select();
});
$("rename").onclose = () => {
  if ($("rename").returnValue === "save") {
    show.banks[show.bank] =
      $("bankName").value.trim() || "Deck " + (show.bank + 1);
    bankMenu();
    mark();
  }
};
act("removeBank", () => {
  if (
    show.banks.length === 1 ||
    !confirm("Remove this deck and all of its cue assignments?")
  )
    return;
  const first = slot(0);
  for (const l of show.layers) {
    cancel(l);
    if (l.active >= first && l.active < first + COLUMNS) {
      mixer.stop(l);
      l.active = -1;
    } else if (l.active >= first + COLUMNS) l.active -= COLUMNS;
    l.clips.splice(first, COLUMNS);
  }
  show.columnRules.splice(first, COLUMNS);
  show.banks.splice(show.bank, 1);
  show.bank = Math.min(show.bank, show.banks.length - 1);
  si = 0;
  showUI();
  mark();
});
for (const [id, offset] of [
  ["layerUp", 1],
  ["layerDown", -1],
])
  act(id, () => {
    const target = li + offset;
    if (target < 0 || target >= show.layers.length) return;
    const l = layer();
    show.layers.splice(li, 1);
    show.layers.splice(target, 0, l);
    li = target;
    deck();
    inspector();
    mark();
  });
function cornerFields() {
  const box = $("corners");
  box.replaceChildren();
  for (const [i, name] of [
    "Top left",
    "Top right",
    "Bottom right",
    "Bottom left",
  ].entries())
    for (const [j, axis] of ["X", "Y"].entries()) {
      const lab = el("label", "", name + " " + axis);
      const field = el("input");
      field.type = "number";
      field.min = 0;
      field.max = 100;
      field.step = 0.1;
      field.value = show.corners[i][j];
      field.onchange = () => {
        const pts = show.corners.map((p) => [...p]);
        pts[i][j] = field.valueAsNumber;
        if (!validMap(pts)) {
          field.value = show.corners[i][j];
          say("Corners must form a convex area within the display.", true);
          return;
        }
        show.corners = pts;
        mapOutput();
        mark();
      };
      lab.append(field);
      box.append(lab);
    }
}
function mapOutput() {
  refreshScreens();
  if (!out || out.closed) return;
  const vid = out.document.querySelector("video");
  if (!vid) return;
  const w = out.innerWidth,
    h = out.innerHeight;
  if (!w || !h) return;
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = show.corners.map(
    ([x, y]) => [(x * w) / 100, (y * h) / 100],
  );
  const dx = x1 - x2,
    ex = x3 - x2,
    dy = y1 - y2,
    ey = y3 - y2,
    sx = x0 - x1 + x2 - x3,
    sy = y0 - y1 + y2 - y3,
    det = dx * ey - ex * dy;
  const g = (sx * ey - ex * sy) / det,
    k = (dx * sy - sx * dy) / det;
  const mat = [
    (x1 - x0 + g * x1) / w,
    (y1 - y0 + g * y1) / w,
    0,
    g / w,
    (x3 - x0 + k * x3) / h,
    (y3 - y0 + k * y3) / h,
    0,
    k / h,
    0,
    0,
    1,
    0,
    x0,
    y0,
    0,
    1,
  ];
  vid.style.transform = "matrix3d(" + mat.join(",") + ")";
  refreshScreens();
}
function resetOutput() {
  if (stream) for (const track of stream.getTracks()) track.stop();
  out = null;
  stream = null;
  $("output").textContent = "Open output ↗";
}
stage.onOutputClosed(resetOutput);
act("output", async () => {
  if (out && !out.closed) {
    out.close();
    return;
  }
  primaryDisplay = (await stage.displays()).selected;
  out = window.open("output.html", "stageworks-program");
  if (!out) throw Error("Output window could not open.");
  const win = out;
  try {
    let vid;
    for (let i = 0; i < 100; i++) {
      if (win.closed) return;
      vid = win.document.querySelector("video");
      if (vid) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    if (!vid) throw Error("Output display did not initialize.");
    stream = captureProgram();
    vid.srcObject = stream;
    await vid.play();
    mapOutput();
    win.addEventListener("resize", mapOutput);
    $("output").textContent = "Close output";
    say("Program output live. Escape closes the output window.");
  } catch (err) {
    if (!win.closed) win.close();
    throw err;
  }
});
act("settings", async () => {
  const { list: displays, selected } = await stage.displays(),
    select = $("display"),
    prev = String(selected);
  select.replaceChildren();
  displays.forEach((d) =>
    select.add(option(d.id, d.label + " · " + d.width + " × " + d.height)),
  );
  if ([...select.options].some((o) => o.value === prev)) select.value = prev;
  await stage.target(Number(select.value));
  $("config").showModal();
});
act("closeConfig", () => $("config").close());
$("display").onchange = () =>
  stage
    .target(Number($("display").value))
    .then(() => {
      primaryDisplay = Number($("display").value);
      mapOutput();
    })
    .catch(async (e) => {
      $("display").value = (await stage.displays()).selected;
      say(e.message, true);
    });
$("frameRate").onchange = () => {
  if (rec || out || screens.size) {
    $("frameRate").value = show.frameRate;
    say("Close output and finish recording before changing frame rate.", true);
    return;
  }
  show.frameRate = Number($("frameRate").value);
  showUI();
  mark();
};
$("resolution").onchange = () => {
  if (rec) {
    $("resolution").value = show.width;
    say("Finish recording before changing resolution.", true);
    return;
  }
  show.width = Number($("resolution").value);
  showUI();
  mark();
};
act("resetMap", () => {
  show.corners = mapping();
  cornerFields();
  mapOutput();
  mark();
});
act("osc", async () => {
  osc = await stage.osc(osc ? 0 : Number($("port").value));
  $("osc").textContent = osc ? "Disable OSC" : "Enable OSC";
  $("port").disabled = osc;
  say(osc ? "OSC listening on localhost." : "OSC stopped.");
});
stage.onOSCError((e) => {
  osc = false;
  $("osc").textContent = "Enable OSC";
  $("port").disabled = false;
  say(e, true);
});
stage.onOSC((addr, v) => {
  if (addr === "/stage/column") launchColumn(Math.round(v) - 1);
  if (addr === "/stage/master") master(v);
  if (addr === "/stage/blackout") blackout(v !== 0);
});
let clockInput = null,
  clockTicks = 0,
  clockStart = 0,
  beatCount = 0,
  lastPulse = 0;
function midiTiming(id, code, t) {
  if (!$("clockSync").checked) return;
  if (code === 0xfa || t - lastPulse > 1500) {
    clockInput = id;
    clockTicks = 0;
    clockStart = 0;
    beatCount = 0;
  }
  if (clockInput === null) clockInput = id;
  if (id !== clockInput) return;
  if (code === 0xfc) {
    clockStart = 0;
    clockTicks = 0;
    beatCount = 0;
    clockInput = null;
    return;
  }
  if (code !== 0xf8) return;
  lastPulse = t;
  if (clockTicks === 0) {
    if (clockStart) {
      const bpm = 60000 / (t - clockStart);
      if (bpm >= 30 && bpm <= 300) {
        const rounded = Math.round(bpm * 10) / 10;
        if (show.bpm !== rounded) {
          show.bpm = rounded;
          mark();
        }
      }
    }
    if (beatCount % 4 === 0) epoch = t;
    clockStart = t;
    beatCount++;
  }
  clockTicks = (clockTicks + 1) % 24;
}
function hookMidi() {
  for (const input of midi.inputs.values())
    input.onmidimessage = ({ data: [type, n, v], timeStamp }) => {
      if ([0xf8, 0xfa, 0xfc].includes(type)) {
        midiTiming(input.id, type, timeStamp);
        return;
      }
      if ((type & 240) === 144 && v > 0 && n >= 36 && n <= 45)
        launchColumn(n - 36);
      if ((type & 240) === 176) studioCC(n, v);
      if ((type & 240) === 176 && n === 7) master(v / 127);
    };
}
act("midi", async () => {
  if (midi) {
    midi.onstatechange = null;
    for (const input of midi.inputs.values()) {
      input.onmidimessage = null;
      await input.close();
    }
    midi = null;
    $("midi").textContent = "Enable MIDI";
    return;
  }
  midi = await navigator.requestMIDIAccess({ sysex: false });
  hookMidi();
  midi.onstatechange = hookMidi;
  $("midi").textContent = "Disable MIDI";
  say("MIDI enabled · " + midi.inputs.size + " inputs.");
});
act("shot", async () => {
  const blob = await new Promise((r) => $("program").toBlob(r, "image/png"));
  if (!blob) throw Error("Snapshot failed.");
  if (await stage.snapshot(new Uint8Array(await blob.arrayBuffer()), false))
    say("Snapshot saved.");
});
act("record", async () => {
  if (rec) {
    if (rec.state === "recording") rec.stop();
    return;
  }
  if (savingCapture) return;
  mixer.audio();
  const media = captureProgram();
  for (const t of mixer.audioFeed.stream.getAudioTracks())
    media.addTrack(t.clone());
  const mime = ["video/webm;codecs=vp8,opus", "video/webm"].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
  if (!mime) {
    media.getTracks().forEach((t) => t.stop());
    throw Error("WebM recording is unavailable.");
  }
  const recorder = new MediaRecorder(media, {
    mimeType: mime,
    videoBitsPerSecond: 5000000,
  });
  const parts = [];
  let total = 0,
    failed = false;
  recorder.ondataavailable = (e) => {
    if (e.data.size) {
      parts.push(e.data);
      total += e.data.size;
    }
    if (total >= 230 * 1024 * 1024 && recorder.state === "recording")
      recorder.stop();
  };
  recorder.onerror = (e) => {
    failed = true;
    say("Recording error · " + (e.error?.message || "Encoder failed."), true);
  };
  recorder.onstop = async () => {
    savingCapture = true;
    rec = null;
    media.getTracks().forEach((t) => t.stop());
    $("record").disabled = true;
    $("record").textContent = "Saving…";
    try {
      if (!failed && total) {
        const file = new Blob(parts, { type: mime });
        const ok = await stage.snapshot(
          new Uint8Array(await file.arrayBuffer()),
          true,
        );
        say(ok ? "Recording saved." : "Recording discarded.");
      } else if (!failed) say("Recording contained no frames.", true);
    } catch (e) {
      say(e.message, true);
    } finally {
      savingCapture = false;
      $("record").disabled = false;
      $("record").textContent = "● Record";
      $("record").classList.remove("on");
      mark(dirty);
    }
  };
  try {
    recorder.start(1000);
  } catch (err) {
    media.getTracks().forEach((t) => t.stop());
    throw err;
  }
  rec = recorder;
  mark(dirty);
  $("record").textContent = "■ Stop recording";
  $("record").classList.add("on");
  say("Recording program and audio.");
});
document.addEventListener("keydown", (e) => {
  if (
    e
      .composedPath()
      .some((n) => ["INPUT", "TEXTAREA", "SELECT"].includes(n?.tagName)) ||
    document.querySelector("dialog[open]") ||
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
  )
    return;
  if (e.key.length === 1 && show.keys.includes(e.key.toLowerCase())) {
    e.preventDefault();
    launchColumn(show.keys.indexOf(e.key.toLowerCase()));
  }
  if (e.key.toLowerCase() === "b") {
    e.preventDefault();
    blackout(!black);
  }
});
install(demo(), "First light");
setTimeout(backgroundFrame, 50);
requestAnimationFrame(drawFrame);
