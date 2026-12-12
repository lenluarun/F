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
const thumbs = {},
  pending = new Map(),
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
function mark(value = true) {
  window.dispatchEvent(new Event("studio-update"));
  dirty = value;
  $("showName").textContent = title + (dirty ? " •" : "");
  window.stage
    .dirty(dirty, !!rec || savingCapture)
    .catch((e) => say(e.message, true));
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
  l.active = i;
  mixer.launch(l, l.clips[i], show.fade);
}
function cue(entries) {
  function play() {
    for (const [l, i] of entries) {
      if (l.clips[i]) start(l, i);
    }
    mark();
    deck();
    inspector();
  }
  entries = entries.filter(([l, i]) => l.clips[i]);
  if (!entries.length) return;
  for (const [l] of entries) cancel(l);
  if (!show.quant) {
    play();
    return;
  }
  const span = (60000 / show.bpm) * show.quant,
    delay = span - ((performance.now() - epoch) % span);
  for (const [l, i] of entries) {
    pending.set(
      l,
      setTimeout(() => {
        start(l, i);
        mark();
        deck();
        inspector();
      }, delay),
    );
  }
  say("Cue queued for the next " + (show.quant === 1 ? "beat" : "bar") + ".");
  deck();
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
    cue(show.layers.map((l) => [l, slot(i)]));
  }
}
function deck() {
  window.dispatchEvent(new Event("studio-update"));
  const grid = $("deck");
  grid.replaceChildren();
  const head = el("div", "track trackhead");
  head.append(el("span", "muted", "LAYER / COLUMN"));
  for (let i = 0; i < COLUMNS; i++) {
    const b = button("▶  " + (i + 1), () => launchColumn(i));
    b.title = "Launch column " + (i + 1);
    head.append(b);
  }
  grid.append(head);
  for (let j = show.layers.length - 1; j >= 0; j--) {
    const l = show.layers[j],
      row = el("div", "track"),
      lead = el("div", "trackname");
    const pick = button(
      l.name,
      () => {
        li = j;
        deck();
        inspector();
      },
      j === li ? "on" : "",
    );
    const halt = button("■", () => stop(l));
    halt.title = "Stop " + l.name;
    lead.append(pick, halt);
    row.append(lead);
    l.clips.slice(slot(0), slot(0) + COLUMNS).forEach((clip, i) => {
      const b = el(
        "button",
        "slot" +
          (clip ? "" : " empty") +
          (j === li && si === i ? " selected" : "") +
          (l.active === slot(i) ? " playing" : ""),
      );
      b.title =
        l.name +
        " · " +
        (i + 1) +
        " · " +
        (clip?.name || "Empty") +
        " (Shift-click to select)";
      b.setAttribute("aria-label", b.title);
      if (clip) {
        const uri =
          thumbs[clip.name] && clip.kind === "generator"
            ? thumbs[clip.name]
            : clip.kind === "image"
              ? "stage-media://" + clip.id + "/"
              : null;
        if (uri) {
          const im = el("img");
          im.alt = "";
          im.src = uri;
          b.append(im);
        } else b.append(el("i", "kind", clip.kind === "audio" ? "♫" : "▷"));
        b.append(el("span", "", clip.name));
      } else b.textContent = "+";
      b.onclick = (e) => {
        li = j;
        si = i;
        if (clip && !e.shiftKey) cue([[l, slot(i)]]);
        deck();
        inspector();
      };
      row.append(b);
    });
    grid.append(row);
  }
  $("selection").textContent =
    layer().name +
    "  /  Slot " +
    (si + 1) +
    (pending.has(layer()) ? "  ·  Cue queued" : "");
  $("clearClip").disabled = !layer().clips[slot()];
  $("previewClip").disabled =
    !layer().clips[slot()] || layer().clips[slot()].kind === "camera";
  $("add").disabled = show.layers.length >= 8;
  $("remove").disabled = show.layers.length === 1;
}
const names = {
  panX: "Pan X",
  panY: "Pan Y",
  rotate: "Rotation",
  hue: "Hue shift",
  react: "Audio zoom",
};
function inspector() {
  const l = layer();
  $("layerTag").textContent = "L" + (li + 1);
  $("layerName").value = l.name;
  $("blend").value = l.blend;
  $("fit").value = l.fit;
  $("side").value = l.side;
  $("layerUp").disabled = li === show.layers.length - 1;
  $("layerDown").disabled = li === 0;
  for (const k of Object.keys(FX)) {
    $("fx-" + k).value = l[k];
    $("val-" + k).textContent = l[k];
  }
  for (const [k, on] of [
    ["loop", l.loop],
    ["mute", l.muted],
    ["pause", mixer.tracks.get(l)?.paused],
    ["blackout", black],
  ])
    $(k).classList.toggle("on", !!on);
  $("pause").disabled = !mixer.tracks.has(l);
  $("live").textContent = black ? "● BLACKOUT" : "● LIVE";
}
function showUI() {
  bankMenu();
  $("cross").value = show.cross;
  $("master").value = show.master;
  $("bpm").value = show.bpm;
  $("quant").value = show.quant;
  $("fade").value = show.fade;
  $("resolution").value = show.width;
  $("frameRate").value = show.frameRate;
  $("format").textContent =
    show.width +
    " × " +
    (show.width * 9) / 16 +
    "  /  " +
    show.frameRate +
    " FPS target";
  deck();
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
for (const blend of BLENDS)
  $("blend").add(
    option(
      blend,
      { "source-over": "Normal", lighter: "Add" }[blend] ||
        blend[0].toUpperCase() + blend.slice(1),
    ),
  );
for (const [k, [min, max, , step]] of Object.entries(FX)) {
  const label = el(
      "label",
      "slider",
      names[k] || k[0].toUpperCase() + k.slice(1),
    ),
    input = el("input"),
    value = el("output");
  input.type = "range";
  input.min = min;
  input.max = max;
  input.step = step;
  input.id = "fx-" + k;
  value.id = "val-" + k;
  input.oninput = () => {
    layer()[k] = Number(input.value);
    value.textContent = layer()[k];
    mark();
  };
  label.append(input, value);
  $("params").append(label);
}
for (const name of PRESETS) {
  const cv = el("canvas");
  cv.width = 160;
  cv.height = 90;
  drawPreset(cv.getContext("2d"), name, 160, 90, 1);
  thumbs[name] = cv.toDataURL();
  const b = el("button", "preset"),
    im = el("img");
  im.alt = "";
  im.src = thumbs[name];
  b.append(im, el("span", "", name));
  b.onclick = () => {
    const l = layer();
    cancel(l);
    l.clips[slot()] = { kind: "generator", name };
    start(l, slot());
    deck();
    inspector();
    mark();
  };
  $("sources").append(b);
}
$("layerName").onchange = () => {
  layer().name = $("layerName").value.trim() || "Layer " + (li + 1);
  deck();
  inspector();
  mark();
};
for (const k of ["fit", "blend", "side"])
  $(k).onchange = () => {
    layer()[k] = $(k).value;
    mark();
  };
for (const [id, k] of [
  ["loop", "loop"],
  ["mute", "muted"],
])
  act(id, () => {
    layer()[k] = !layer()[k];
    inspector();
    mark();
  });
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
  $("master").value = show.master;
  mark();
}
$("master").oninput = () => master(Number($("master").value));
function blackout(v) {
  window.dispatchEvent(new Event("studio-update"));
  black = v;
  inspector();
}
act("blackout", () => blackout(!black));
function tempo(v) {
  show.bpm = bounded(v, 30, 300, 120);
  $("bpm").value = show.bpm;
  epoch = performance.now();
  mark();
}
$("bpm").onchange = () => tempo(Number($("bpm").value));
act("tap", () => {
  const t = performance.now();
  if (t - taps.at(-1) > 2000) taps.length = 0;
  taps.push(t);
  if (taps.length > 5) taps.shift();
  if (taps.length >= 2)
    tempo(Math.round((60000 * (taps.length - 1)) / (t - taps[0])));
});
for (const k of ["quant", "fade"])
  $(k).onchange = () => {
    show[k] = Number($(k).value);
    mark();
  };
$("seek").oninput = () => {
  const m = mixer.media(layer());
  if (m && Number.isFinite(m.duration))
    m.currentTime = m.duration * Number($("seek").value);
};
function tick(t) {
  if (t - tick.last >= 1000 / show.frameRate - 1) {
    try {
      mixer.frame(show, black, t);
    } catch (err) {
      if (mixer.gpu?.ready) {
        mixer.gpu.ready = false;
        say("Switched to Canvas 2D · " + err.message, true);
      } else throw err;
    }
    mixer.frames = (mixer.frames || 0) + 1;
    tick.last = t;
  }
  if (t - tick.ui > 110) {
    $("meter").value = mixer.level || 0;
    const m = mixer.media(layer()),
      ok =
        m instanceof HTMLMediaElement &&
        Number.isFinite(m.duration) &&
        m.duration > 0;
    $("seek").disabled = !ok;
    if (ok) {
      if (document.activeElement !== $("seek"))
        $("seek").value = m.currentTime / m.duration;
      $("time").textContent = clockLabel(m.currentTime);
    } else {
      $("time").textContent = "—";
      $("seek").value = 0;
    }
    tick.ui = t;
  }
  requestAnimationFrame(tick);
}
tick.last = -100;
tick.ui = -100;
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
  show.banks.push("Deck " + (show.banks.length + 1));
  for (const l of show.layers) l.clips.push(...Array(COLUMNS).fill(null));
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
$("cross").oninput = () => {
  show.cross = Number($("cross").value);
  mark();
};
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
    stream = $("program").captureStream(show.frameRate);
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
          $("bpm").value = rounded;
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
  const media = $("program").captureStream(show.frameRate);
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
requestAnimationFrame(tick);
