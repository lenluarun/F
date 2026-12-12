"use strict";
function clipAt() {
  return layer().clips[slot()];
}
function scopeNode(scope) {
  return {
    Clip: clipAt(),
    Layer: layer(),
    Composition: show,
    Group: show.groups[layer().group - 1],
  }[scope];
}
function fxState(scope) {
  const node = scopeNode(scope);
  if (!node) return;
  if (scope === "Clip") return (node.params ??= {});
  if (scope === "Group") return node;
  return node.effect;
}
function replaceCell(l, i, c) {
  cancel(l);
  if (l.active === i) {
    mixer.stop(l);
    l.active = -1;
  }
  l.clips[i] = c;
}
function blankClip() {
  return { kind: "generator", name: "Blank", params: {} };
}
studio.dropCell = (from, index, row, col, copy) => {
  const src = show.layers[from],
    dest = show.layers[row],
    to = slot(col);
  if (
    !src?.clips[index] ||
    !dest ||
    col < 0 ||
    col >= COLUMNS ||
    (src === dest && index === to)
  )
    return;
  const clip = src.clips[index];
  if (copy) replaceCell(dest, to, structuredClone(clip));
  else {
    const active = src.active === index,
      other = dest.active === to;
    cancel(src);
    cancel(dest);
    [src.clips[index], dest.clips[to]] = [dest.clips[to], clip];
    if (src === dest) {
      if (active) src.active = to;
      else if (other) src.active = index;
    } else {
      // Follow live sources across layers without restarting their decoders.
      const a = mixer.tracks.get(src),
        b = mixer.tracks.get(dest);
      if (active && a && (!b || other)) {
        mixer.tracks.set(dest, a);
        dest.active = to;
        mixer.tracks.delete(src);
        src.active = -1;
      } else if (active) {
        mixer.stop(src);
        src.active = -1;
      }
      if (other && b && (!a || active)) {
        mixer.tracks.set(src, b);
        src.active = index;
        if (!active) {
          mixer.tracks.delete(dest);
          dest.active = -1;
        }
      } else if (other) {
        mixer.stop(dest);
        dest.active = -1;
      }
    }
  }
  studio.selection = "";
  choose(row, col);
  mark();
};
function captureNode(scope, cut) {
  const bank = slot(0),
    l = layer(),
    group = l.group;
  let data;
  if (scope === "Layer") {
    data = structuredClone(l);
    if (cut) {
      cancel(l);
      mixer.stop(l);
      show.layers[li] = baseLayer(li + 1, show.banks.length);
    }
  } else if (scope === "Group") {
    if (!group) return;
    const members = show.layers.filter((x) => x.group === group);
    data = structuredClone({ settings: show.groups[group - 1], members });
    if (cut) {
      for (const x of members) {
        cancel(x);
        mixer.stop(x);
        Object.assign(
          x,
          baseLayer(show.layers.indexOf(x) + 1, show.banks.length),
        );
      }
      show.groups[group - 1] = { ...rules(), ...readLook(), opacity: 1 };
    }
  } else {
    const range = scope === "Deck" || scope === "Column" || studio.selection;
    const start = scope === "Column" || !range ? slot() : bank;
    const width = scope === "Column" || !range ? 1 : COLUMNS;
    const cells = [];
    for (const [row, x] of show.layers.entries()) {
      if (!range && x !== l) continue;
      for (let j = 0; j < width; j++) {
        const c = x.clips[start + j];
        if (!c && scope === "Clip" && studio.selection !== "all") continue;
        cells.push({ row, col: j, clip: structuredClone(c) });
        if (cut) replaceCell(x, start + j, null);
      }
    }
    if (!cells.length) return;
    data = { cells, range: !!range, name: show.banks[show.bank] };
    if (scope !== "Clip") {
      data.rules = structuredClone(
        show.columnRules.slice(start, start + width),
      );
      if (cut)
        for (let j = 0; j < width; j++) show.columnRules[start + j] = rules();
    }
  }
  studio.selection = "";
  if (cut) {
    mark();
    showUI();
  }
  say((cut ? "Cut " : "Copied ") + scope.toLowerCase());
  return { scope, data };
}
function pasteNode({ scope, data }) {
  const adjusted = (x) => {
    const l = structuredClone(x);
    l.active = -1;
    l.clips = Array.from(
      { length: COLUMNS * show.banks.length },
      (_, i) => l.clips[i] ?? null,
    );
    return l;
  };
  if (scope === "Layer") {
    cancel(layer());
    mixer.stop(layer());
    show.layers[li] = adjusted(data);
  } else if (scope === "Group") {
    const group =
      layer().group ||
      [1, 2, 3, 4].find((n) => !show.layers.some((x) => x.group === n));
    if (!group) return say("No unused group", true);
    const old = show.layers.filter((x) => x.group === group);
    if (show.layers.length - old.length + data.members.length > 8)
      return say("Group exceeds layer limit", true);
    for (const x of old) {
      cancel(x);
      mixer.stop(x);
    }
    show.layers = show.layers.filter((x) => x.group !== group);
    show.groups[group - 1] = structuredClone(data.settings);
    li = show.layers.length;
    show.layers.push(...data.members.map((x) => ({ ...adjusted(x), group })));
  } else {
    const start = data.range && scope !== "Column" ? slot(0) : slot();
    if (data.cells.some((cell) => data.range && !show.layers[cell.row]))
      return say("Add destination layers first", true);
    for (const cell of data.cells)
      replaceCell(
        data.range ? show.layers[cell.row] : layer(),
        start + cell.col,
        structuredClone(cell.clip),
      );
    if (data.rules)
      show.columnRules.splice(
        start,
        data.rules.length,
        ...structuredClone(data.rules),
      );
    if (scope === "Deck") show.banks[show.bank] = data.name;
  }
  studio.selection = "";
  mark();
  showUI();
}
studio.edit = (key, value) => {
  const c = clipAt(),
    l = layer();
  if (key === "blank") replaceCell(l, slot(), blankClip());
  else if (key === "selection") studio.selection = value;
  else if (!c) return;
  else if (key === "thumbnail") c.thumbnail = value;
  else if (key === "persistent") {
    if (
      value &&
      show.banks.some((_, b) => b !== show.bank && l.clips[b * COLUMNS + si]) &&
      !confirm("Replace other clips at this position on all decks?")
    )
      return;
    c.persistent = value;
    show.banks.forEach((_, b) => {
      const i = b * COLUMNS + si;
      if (i !== slot() && (value || l.clips[i]?.persistent))
        replaceCell(l, i, value ? c : structuredClone(c));
    });
  } else if (key === "transport") {
    c.transport = value;
    c.params ??= {};
    c.params.sync = value === "BPM Sync" ? 4 : 0;
    c.params.loop = value !== "Autopilot";
    if (value === "SMPTE") studio.command("performanceTools");
  } else if (key === "fit") {
    c.params ??= {};
    c.params.fit = value;
  } else if (
    [
      "snap",
      "target",
      "trigger",
      "fader",
      "ignore",
      "color",
      "stripAudio",
      "stripVideo",
    ].includes(key)
  )
    c[key] = value;
  if (key !== "selection") mark();
  else refreshDesk();
};
studio.addFX = (row, col, look) => {
  choose(row, col);
  if (!clipAt()) replaceCell(layer(), slot(), blankClip());
  const chain = (clipAt().chain ??= []);
  if (chain.length >= 8) return say("Effect chain is full", true);
  if (looks.includes(look)) chain.push({ look, amount: 1 });
  else if (
    ["hue", "saturation", "brightness", "contrast", "blur", "react"].includes(
      look,
    )
  ) {
    clipAt().filters ??= {};
    clipAt().filters[look] = {
      hue: 74,
      saturation: 1.8,
      brightness: 1.3,
      contrast: 1.7,
      blur: 4,
      react: 0.5,
    }[look];
  }
  mark();
};
studio.looks = looks.slice(1);
studio.releasePiano = (c) => {
  for (const l of show.layers) {
    if (mixer.tracks.get(l)?.now.clip === c) stop(l);
    if (l.clips.indexOf(c) >= 0) cancel(l);
  }
};
studio.selection = "";
studio.clipboardScope = "Clip";

studio.mixNames = Object.fromEntries(
  [...Object.keys(recipes), ...Object.keys(customMix)].map((n) => [n, n]),
);
const mixerButton = button("Blend modes", blendPicker);
mixerButton.id = "blendModes";
mixerButton.hidden = true;
document.body.append(mixerButton);
