"use strict";
const COLUMNS = 10;
const FX = {
  opacity: [0, 1, 1, 0.01],
  volume: [0, 1, 0.8, 0.01],
  speed: [0.25, 4, 1, 0.05],
  zoom: [0.2, 3, 1, 0.01],
  panX: [-1, 1, 0, 0.01],
  panY: [-1, 1, 0, 0.01],
  rotate: [-180, 180, 0, 1],
  hue: [-180, 180, 0, 1],
  saturation: [0, 3, 1, 0.05],
  brightness: [0, 2, 1, 0.05],
  contrast: [0, 3, 1, 0.05],
  blur: [0, 16, 0, 0.25],
  react: [0, 1, 0, 0.01],
};
const BLENDS = [
  "source-over",
  "screen",
  "lighter",
  "multiply",
  "overlay",
  "difference",
  "color-dodge",
  "color-burn",
  ...Object.keys(recipes),
  ...Object.keys(customMix),
];
const PRESETS = [
  "Helix",
  "Embers",
  "Lattice",
  "Tide",
  "Orbit",
  "Prism",
  "Timecode",
  "Starfield",
  "Chromatic rings",
  ...patterns.keys(),
  "Blank",
];
const mapping = () => [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];
function baseLayer(n, banks = 1) {
  return {
    name: "Layer " + n,
    clips: Array(COLUMNS * banks).fill(null),
    active: -1,
    group: 0,
    effect: { look: "Off", amount: 1 },
    mod: { wave: "Off", target: "opacity", depth: 0.5, beats: 4 },
    side: "Thru",
    solo: false,
    videoMute: false,
    bypass: false,
    blend: "source-over",
    fit: "cover",
    loop: true,
    muted: false,
    ...Object.fromEntries(Object.entries(FX).map(([k, v]) => [k, v[2]])),
  };
}
function demo() {
  const a = baseLayer(1),
    b = baseLayer(2),
    c = baseLayer(3);
  PRESETS.slice(0, 5).forEach(
    (p, i) => (a.clips[i] = { kind: "generator", name: p }),
  );
  a.active = 0;
  b.clips[0] = { kind: "generator", name: "Orbit" };
  b.clips[2] = { kind: "generator", name: "Tide" };
  b.blend = "screen";
  b.opacity = 0.45;
  c.clips[1] = { kind: "generator", name: "Lattice" };
  c.blend = "lighter";
  c.opacity = 0.35;
  const d = baseLayer(4);
  const gen = (name) => ({ kind: "generator", name });
  d.clips[0] = gen("Starfield");
  d.clips[2] = gen("Embers");
  d.clips[3] = gen("Prism");
  c.clips[0] = gen("Timecode");
  c.active = 0;
  c.opacity = 1;
  c.blend = "screen";
  b.clips[1] = gen("Helix");
  b.clips[3] = gen("Chromatic rings");
  return {
    version: 1,
    columns: COLUMNS,
    volume: 1,
    pan: 0,
    speed: 1,
    layers: [a, b, c, d],
    banks: ["Deck 1"],
    bank: 0,
    cross: 0.5,
    width: 1920,
    frameRate: 60,
    bpm: 120,
    quant: 0,
    fade: 0.5,
    master: 1,
    corners: mapping(),
  };
}
const bounded = (n, min, max, def) =>
  Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
function validMap(points) {
  if (
    !Array.isArray(points) ||
    points.length !== 4 ||
    !points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((v) => Number.isFinite(v) && v >= 0 && v <= 100),
    )
  )
    return false;
  return points.every((a, i) => {
    let b = points[(i + 1) % 4],
      c = points[(i + 2) % 4];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 10;
  });
}
function validTimecode(value) {
  return (
    typeof value === "string" &&
    /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d:[0-2]\d$/.test(value)
  );
}
function rules(o) {
  return {
    label: String(o?.label || "").slice(0, 24),
    color: [
      "#3b82f6",
      "#a855f7",
      "#f59e0b",
      "#22c55e",
      "#14b8a6",
      "#ec4899",
    ].includes(o?.color)
      ? o.color
      : "",
    fader: typeof o?.fader === "boolean" ? o.fader : null,
    snap: [0, 0.25, 0.5, 1, 2, 4, 8, 16].includes(o?.snap) ? o.snap : null,
    ignore: typeof o?.ignore === "boolean" ? o.ignore : null,
  };
}
function readChain(v) {
  return Array.isArray(v) ? v.slice(0, 8).map(readLook) : [];
}
function sanitizeClip(c) {
  const n = normalizeClip(c);
  if (!n) return null;
  const p = c.params || {};
  Object.assign(n, rules(c));
  n.ltc = validTimecode(c.ltc) ? c.ltc : "";
  n.params = readLook(p);
  n.chain = readChain(c.chain);
  if (c.filters)
    n.filters = Object.fromEntries(
      ["hue", "saturation", "brightness", "contrast", "blur", "react"]
        .filter((k) => Number.isFinite(c.filters[k]))
        .map((k) => [k, bounded(c.filters[k], ...FX[k])]),
    );
  if (["cover", "contain", "stretch", "original"].includes(p.fit))
    n.params.fit = p.fit;
  if (
    !/^data:image\/(png|jpeg);base64,/.test(n.thumbnail) ||
    n.thumbnail.length > 180000
  )
    delete n.thumbnail;
  if (["Forward", "Reverse", "Ping pong", "Random"].includes(p.direction))
    n.params.direction = p.direction;
  n.params.sync = bounded(p.sync, 0, 256, 0);
  for (const [k, lo, hi, def] of [
    ["panX", -1, 1, 0],
    ["panY", -1, 1, 0],
    ["zoom", 0.2, 3, 1],
    ["rotate", -180, 180, 0],
    ["speed", 0.1, 4, 1],
  ])
    if (Number.isFinite(p[k])) n.params[k] = bounded(p[k], lo, hi, def);
  if (typeof p.loop === "boolean") n.params.loop = p.loop;
  if (BLENDS.includes(p.blend)) n.params.blend = p.blend;
  n.cues = Array.isArray(c.cues)
    ? c.cues.slice(0, 4).map((v) => (Number.isFinite(v) && v >= 0 ? v : null))
    : [];
  return n;
}
function normalizeClip(c) {
  if (!c || typeof c !== "object") return null;
  if (c.kind === "generator" && PRESETS.includes(c.name))
    return { ...c, kind: c.kind, name: c.name };
  if (c.kind === "camera" && typeof c.device === "string")
    return {
      kind: "camera",
      name: String(c.name || "Live camera").slice(0, 90),
      device: c.device.slice(0, 256),
    };
  if (!c.file || !c.id || !["audio", "video", "image"].includes(c.kind))
    return null;
  const start = Number.isFinite(c.inPoint) && c.inPoint >= 0 ? c.inPoint : 0;
  const end =
    Number.isFinite(c.outPoint) && c.outPoint > start ? c.outPoint : null;
  return { ...c, inPoint: start, outPoint: end };
}
function normalize(input) {
  if (
    input.version !== 1 ||
    !Array.isArray(input.layers) ||
    !input.layers.length ||
    input.layers.length > 8
  )
    throw Error("Invalid show.");
  const out = demo();
  if (
    input.banks !== undefined &&
    (!Array.isArray(input.banks) ||
      !input.banks.length ||
      input.banks.length > 16)
  )
    throw Error("Invalid deck list.");
  out.banks = (input.banks || ["Deck 1"]).map((s, i) =>
    String(s || "Deck " + (i + 1)).slice(0, 24),
  );
  out.bank = Number.isInteger(input.bank)
    ? bounded(input.bank, 0, out.banks.length - 1, 0)
    : 0;
  out.chain = Array.isArray(input.chain)
    ? input.chain.slice(0, 8).map(readLook)
    : [];
  out.screens = mappedScreens(input.screens);
  out.keys = validKeys(input.keys) ? input.keys : "1234567890";
  const m = input.map || {};
  out.map = {
    overlay: ["Test card", "8 × 8 grid"].includes(m.overlay)
      ? m.overlay
      : "Off",
    mask: ["Circle", "Triangle", "Heart", "Square"].includes(m.mask)
      ? m.mask
      : "Off",
    left: bounded(m.left, 0, 0.5, 0),
    right: bounded(m.right, 0, 0.5, 0),
  };
  out.notes = String(input.notes ?? "").slice(0, 16000);
  out.effect = readLook(input.effect);
  out.groups = Array.from({ length: 4 }, (_, i) => ({
    ...rules(input.groups?.[i]),
    ...readLook(input.groups?.[i]),
    chain: readChain(input.groups?.[i]?.chain),
    opacity: bounded(input.groups?.[i]?.opacity, 0, 1, 1),
  }));
  out.columnRules = Array.from({ length: out.banks.length * COLUMNS }, (_, i) =>
    rules(input.columnRules?.[i]),
  );
  out.cross = bounded(input.cross, 0, 1, 0.5);
  out.layers = input.layers.map((l, i) => {
    const n = baseLayer(i + 1, out.banks.length);
    n.name = String(l.name || n.name).slice(0, 28);
    if (
      !Array.isArray(l.clips) ||
      ![8 * out.banks.length, COLUMNS * out.banks.length].includes(
        l.clips.length,
      )
    )
      throw Error("Invalid clip slots.");
    const legacy = l.clips.length === 8 * out.banks.length;
    n.clips = out.banks.flatMap((_, bank) => {
      const size = legacy ? 8 : COLUMNS;
      const row = l.clips
        .slice(bank * size, (bank + 1) * size)
        .map(sanitizeClip);
      while (row.length < COLUMNS) row.push(null);
      return row;
    });
    for (const [i, c] of n.clips.entries())
      if (c?.persistent)
        for (let j = i % COLUMNS; j < n.clips.length; j += COLUMNS)
          n.clips[j] = c;
    n.active =
      Number.isInteger(l.active) && l.clips[l.active]
        ? legacy
          ? Math.floor(l.active / 8) * COLUMNS + (l.active % 8)
          : l.active
        : -1;
    for (const [k, [min, max, def]] of Object.entries(FX))
      n[k] = bounded(l[k], min, max, def);
    Object.assign(n, rules(l));
    n.group = Number.isInteger(l.group) ? bounded(l.group, 0, 4, 0) : 0;
    n.effect = readLook(l.effect);
    n.chain = readChain(l.chain);
    const mod = l.mod || {};
    n.mod = {
      wave: waves.includes(mod.wave) ? mod.wave : "Off",
      target: Object.hasOwn(FX, mod.target) ? mod.target : "opacity",
      depth: bounded(mod.depth, 0, 1, 0.5),
      beats: bounded(mod.beats, 0.125, 64, 4),
    };
    n.controls = Object.fromEntries(
      Object.entries(l.controls || {}).filter(
        ([k, v]) =>
          Object.hasOwn(FX, k) && Number.isInteger(v) && v >= 0 && v <= 127,
      ),
    );
    n.side = ["Thru", "A", "B"].includes(l.side) ? l.side : "Thru";
    n.blend = BLENDS.includes(l.blend) ? l.blend : n.blend;
    n.fit = ["contain", "cover", "stretch"].includes(l.fit) ? l.fit : n.fit;
    n.loop = l.loop !== false;
    n.muted = l.muted === true;
    for (const k of ["solo", "bypass", "videoMute"]) n[k] = l[k] === true;
    return n;
  });
  out.width = [640, 1280, 1920].includes(input.width) ? input.width : 1280;
  out.volume = bounded(input.volume, 0, 1, 1);
  out.pan = bounded(input.pan, -1, 1, 0);
  out.speed = bounded(input.speed, 0.1, 4, 1);
  out.frameRate = input.frameRate === 60 ? 60 : 30;
  out.master = bounded(input.master, 0, 1, 1);
  out.bpm = bounded(input.bpm, 20, 500, 120);
  out.quant = [0, 0.25, 0.5, 1, 2, 4, 8, 16].includes(input.quant)
    ? input.quant
    : 0;
  out.fade = [0, 0.25, 0.5, 1, 2].includes(input.fade) ? input.fade : 0.5;
  out.corners = validMap(input.corners) ? input.corners : mapping();
  return out;
}
