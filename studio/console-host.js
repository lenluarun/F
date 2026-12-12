"use strict";

const catalog = new Map(),
  inputKeys = new Set([
    "solo",
    "videoMute",
    "bypass",
    "muted",
    "side",
    "blend",
    "fit",
    "loop",
    ...Object.keys(FX),
  ]);
let cueVolume = 0,
  learnTarget = null;
const refreshDesk = () => window.dispatchEvent(new Event("studio-update"));
const assetKey = (c) => c.id || c.kind + "/" + c.name;
function choose(row, col, fire = false) {
  if (!show.layers[row] || col < 0 || col >= COLUMNS) return;
  studio.launchTarget = layer();
  li = row;
  si = col;
  if (fire) cue([[layer(), slot()]]);
  studio.launchTarget = null;
  inspector();
  deck();
}
function changeLayer(index, key, value) {
  const l = show.layers[index];
  if (!l || !inputKeys.has(key)) return;
  if (
    key === "opacity" &&
    l.opacity === 0 &&
    value > 0 &&
    l.active >= 0 &&
    (l.clips[l.active]?.fader ?? l.fader ?? show.groups[l.group - 1]?.fader)
  )
    start(l, l.active);
  l[key] = value;
  mark();
  inspector();
}
function studioCC(cc, value) {
  if (learnTarget) {
    const { l, key } = learnTarget;
    learnTarget = null;
    l.controls ??= {};
    l.controls[key] = cc;
    say("Assigned MIDI CC " + cc + " to " + key);
    mark();
  }
  let changed = false;
  for (const l of show.layers)
    for (const [key, num] of Object.entries(l.controls || {})) {
      if (num !== cc || !FX[key]) continue;
      const [lo, hi, , step] = FX[key];
      l[key] = Math.max(
        lo,
        Math.min(
          hi,
          +(Math.round((lo + ((hi - lo) * value) / 127) / step) * step).toFixed(
            3,
          ),
        ),
      );
      changed = true;
    }
  if (changed) {
    inspector();
    mark();
  }
}
const builtShow = show;
stage
  .samples()
  .then((clips) => {
    clips.forEach((c) => catalog.set(assetKey(c), c));
    if (show === builtShow && !dirty) {
      const d = show.layers[3],
        c = show.layers[2];
      d.clips[1] = { ...clips.find((a) => a.name === "Ion field.png") };
      d.clips[4] = { ...clips.find((a) => a.kind === "audio") };
      show.layers[1].clips[4] = { ...clips.find((a) => a.kind === "video") };
      c.clips[1] = { ...clips.find((a) => a.kind === "audio") };
      show.layers[0].clips[4] = {
        ...clips.find((a) => a.name === "Rose current.png"),
      };
      li = 2;
      si = 0;
      deck();
      inspector();
    }
    refreshDesk();
  })
  .catch((e) => say(e.message, true));
const presetCards = PRESETS.map((name) => ({ name, kind: "generator" }));
window.studio = {
  browse: stage.browse,
  mediaAction: stage.mediaAction,
  snapshot() {
    const files = new Map(catalog);
    for (const l of show.layers)
      for (const c of l.clips) if (c?.file) files.set(assetKey(c), c);
    return {
      show,
      li,
      si,
      title,
      dirty,
      black,
      rec: !!rec,
      output: screens.size > 0 || (!!out && !out.closed),
      cueVolume,
      learn: learnTarget?.key,
      assets: [...files.values()],
      presets: presetCards,
      selected: layer().clips[slot()],
      status: $("status").textContent,
    };
  },
  mediaURL: (c) => "stage-media://" + c.id + "/",
  drawPreset,
  program: $("program"),
  runtime: mixer,
  choose,
  changeLayer,
  command(id) {
    $(id)?.click();
    setTimeout(refreshDesk, 0);
  },

  column(i) {
    si = i;
    launchColumn(i);
    deck();
  },
  eject(index) {
    stop(show.layers[index]);
  },
  changeShow(key, value) {
    if (key === "master") master(value);
    else if (key === "bpm") tempo(value);
    else if (
      ["cross", "volume", "pan", "speed", "quant", "fade"].includes(key)
    ) {
      show[key] = value;
      mark();
      showUI();
    }
  },
  changeClip(key, value) {
    const c = layer().clips[slot()];
    if (!c) return;
    c.params ??= {};
    c.params[key] = value;
    mark();
  },
  setCueMix(v) {
    cueVolume = v;
    refreshDesk();
  },
  notice: say,
  learn(key) {
    const l = layer();
    if (l.controls?.[key] !== undefined) {
      delete l.controls[key];
      learnTarget = null;
      mark();
    } else if (learnTarget?.key === key && learnTarget.l === l) {
      learnTarget = null;
    } else {
      learnTarget = { l, key };
      if (!midi) $("midi").click();
      say("Move a MIDI controller to assign " + key);
    }
    refreshDesk();
  },
  selectBank(i) {
    $("banks").value = i;
    $("banks").dispatchEvent(new Event("change"));
  },
  assign(c, row = li, col = si) {
    if (!c) return;
    choose(row, col);
    cancel(layer());
    layer().clips[slot()] = {
      ...structuredClone(c),
      params: structuredClone(c.params || {}),
      cues: [...(c.cues || [])],
    };
    start(layer(), slot());
    deck();
    inspector();
    mark();
  },
  async importLibrary() {
    const entries = await stage.pick();
    entries.forEach((c) => catalog.set(assetKey(c), c));
    refreshDesk();
    return entries;
  },
  transport(action) {
    if (action === "sync") {
      epoch = performance.now();
      say("Beat one aligned");
    }
    if (action === "stop") for (const l of show.layers) stop(l);
    if (action === "next") {
      si = (si + 1) % COLUMNS;
      launchColumn(si);
      deck();
    }
    if (action === "play" && !mixer.tracks.size) launchColumn(si);
    if (action === "play" || action === "pause")
      for (const [l, tr] of mixer.tracks)
        if (tr.paused !== (action === "pause")) mixer.pause(l);
    refreshDesk();
  },
  cuePoint(n, time, store) {
    const c = layer().clips[slot()];
    if (!c) return;
    if (store) {
      c.cues ??= [];
      c.cues[n] = Math.max(0, time);
      mark();
    }
    const at = c.cues?.[n] ?? 0;
    if (!store && layer().active === slot()) {
      const tr = mixer.tracks.get(layer());
      if (tr) {
        tr.now.phase = at;
        if (
          tr.now.el instanceof HTMLMediaElement &&
          Number.isFinite(tr.now.el.duration)
        )
          tr.now.el.currentTime = Math.min(at, tr.now.el.duration);
      }
    }
    return at;
  },
  async telemetry() {
    return stage.telemetry();
  },
};
