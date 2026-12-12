import { useEffect, useRef, useState } from "react";
import { host, tab, useDesk } from "../model";
import { BrandPrismIcon } from "../assets/icons";
export const menus: Record<string, Record<string, () => void>> = {
  Stageworks: {
    "Check for Updates…": () => host.command("checkUpdates"),
    "Audio Preferences…": () => host.command("audioPreferences"),
    "Video converter…": () => void host.mediaAction("convert"),
    "Performance tools and notes…": () => host.command("performanceTools"),
    "Save show": () => host.command("save"),
    "Open show…": () => host.command("open"),
    "Workspace & preview…": () => host.command("workspace"),
    "Graphics & decoding…": () => host.command("graphics"),
    "Network remote…": () => host.command("remotePage"),
  },
  Composition: {
    "Undo • relaunch show": () => host.command("undo"),
    "Redo • relaunch show": () => host.command("redo"),

    "Effect chain…": () => host.command("effectChain"),
    "New show": () => host.command("newShow"),
    "Save show": () => host.command("save"),
    "Collect show and media…": () => host.command("collect"),
  },
  Deck: {
    "Duplicate deck": () => host.command("duplicateDeck"),

    "Add deck": () => host.command("addBank"),
    "Rename deck…": () => host.command("renameBank"),
    "Remove deck…": () => host.command("removeBank"),
  },
  Group: {
    "Group effects and opacity…": () => host.command("performanceTools"),
    "Route layer to A": () => host.changeLayer(host.snapshot().li, "side", "A"),
    "Route layer to B": () => host.changeLayer(host.snapshot().li, "side", "B"),
    "Bypass crossfader": () =>
      host.changeLayer(host.snapshot().li, "side", "Thru"),
  },
  Layer: {
    "Blend modes…": () => host.command("blendModes"),
    "Duplicate layer": () => host.command("duplicateLayer"),

    "Pause or resume layer": () => host.command("pause"),
    "Reset layer settings": () => host.command("reset"),
    "Add layer": () => host.command("add"),
    "Move up": () => host.command("layerUp"),
    "Move down": () => host.command("layerDown"),
    "Remove layer…": () => host.command("remove"),
  },
  Column: {
    "Duplicate to empty column": () => host.command("duplicateColumn"),
    "Clear column…": () => host.command("clearColumn"),

    "Launch selected column": () => host.column(host.snapshot().si),
    "Next column": () => host.transport("next"),
  },
  Clip: {
    Launch: () => host.command("triggerClip"),
    Cut: () => host.command("cutSlot"),
    Copy: () => host.command("copySlot"),
    Paste: () => host.command("pasteSlot"),

    "Playback, shaders and modulation…": () => host.command("performanceTools"),
    "Import into slot…": () => host.command("import"),
    "Preview and trim…": () => host.command("previewClip"),
    "Live input…": () => host.command("liveInput"),
    "Clear slot": () => host.command("clearClip"),
  },
  Output: {
    "Screens and slices…": () => host.command("editScreens"),
    "Toggle fullscreen output": () => host.command("output"),
    "Display and corner pin…": () => host.command("settings"),
    "Fixture Editor…": () => host.command("fixtureEditor"),
    "Art-Net lighting…": () => host.command("lighting"),
    Blackout: () => host.command("blackout"),
  },
  Shortcuts: {
    "Keyboard guide": () => host.command("guide"),
    "MIDI and OSC setup…": () => host.command("settings"),
  },
  View: {
    "Composition desk": () => {
      tab("mode", "Composition");
      tab("left", "Composition");
    },
    "Workspace & preview…": () => host.command("workspace"),
    "Graphics & decoding…": () => host.command("graphics"),
    "Network remote…": () => host.command("remotePage"),
  },
  Help: {
    "User manual…": () => host.command("manual"),
    "Quick guide": () => host.command("guide"),
  },
};
const checks = new Map<string, string>();
for (const scope of ["Layer", "Group", "Column", "Deck"]) {
  for (const op of ["Copy", "Cut", "Paste"]) {
    const label = op + " " + scope.toLowerCase(),
      id = op.toLowerCase() + scope + "Node";
    menus[scope][label] = () => host.command(id);
    checks.set(label, id);
  }
}
for (const k of ["Column", "Group", "Layer", "Clip"]) {
  const name = k + " label & color…";
  menus[k][name] = () => host.command("label" + k);
  checks.set(name, "label" + k);
}
for (const k of ["Composition", "Group", "Layer", "Clip"]) {
  menus[k][k + " effect stack…"] = () => host.command("stack" + k);
  checks.set(k + " effect stack…", "stack" + k);
  for (const op of ["copy", "paste"]) {
    const name =
      (op === "copy" ? "Copy " : "Paste ") + k.toLowerCase() + " effects";
    menus[k][name] = () => host.command(op + k);
    checks.set(name, op + k);
  }
}
for (const k of ["Group", "Layer", "Column", "Clip"])
  menus[k]["Launch rules…"] = () => host.command("triggerRules");
for (const [name, id] of Object.entries({
  "Undo • relaunch show": "undo",
  "Redo • relaunch show": "redo",
  "Duplicate layer": "duplicateLayer",
  "Duplicate deck": "duplicateDeck",
  "Preview and trim…": "previewClip",
  "Remove layer…": "remove",
  "Add deck": "addBank",
  "Add layer": "add",
  "Remove deck…": "removeBank",
  "Move up": "layerUp",
  "Move down": "layerDown",
  Launch: "triggerClip",
  Cut: "cutSlot",
  Copy: "copySlot",
  Paste: "pasteSlot",
  "Clear slot": "clearClip",
}))
  checks.set(name, id);
export const disabled = (label: string) =>
  !!checks.get(label) && !host.can(checks.get(label)!);
export function Menu() {
  const [open, set] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const click = (e: Event) => {
        if (!e.composedPath().includes(ref.current!)) set("");
      },
      esc = (e: KeyboardEvent) => {
        if (e.key === "Escape") set("");
      };
    document.addEventListener("pointerdown", click);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", click);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  return (
    <div className="menuBar" ref={ref}>
      {Object.entries(menus).map(([name, items]) => (
        <div className="menuItem" key={name}>
          <button
            aria-expanded={open === name}
            onClick={() => {
              host.clipboardScope = [
                "Deck",
                "Group",
                "Layer",
                "Column",
              ].includes(name)
                ? name
                : "Clip";
              set(open === name ? "" : name);
            }}
          >
            {name}
          </button>
          {open === name && (
            <div className="drop">
              {Object.entries(items).map(([label, fn]) => (
                <button
                  disabled={disabled(label)}
                  key={label}
                  onClick={() => {
                    set("");
                    fn();
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      <button onClick={() => host.command("remotePage")}>Remote</button>
      <button onClick={() => host.command("workspace")}>Workspace</button>
      <button onClick={() => host.command("graphics")}>GPU</button>
    </div>
  );
}
export function Header() {
  const mode = useDesk((s) => s.mode),
    snap = useDesk((s) => s.snap);
  const [tele, set] = useState({
    fps: "—",
    cpu: "—",
    ram: "—",
    engine: "Canvas 2D",
    audio: "Idle",
    gpu: "—",
    mem: "—",
    hz: "—",
  });
  useEffect(() => {
    let last = performance.now(),
      frames = host.runtime.frames || 0,
      done = false;
    const poll = async () => {
      const r = await host.telemetry();
      if (done) return;
      const now = performance.now(),
        n = host.runtime.frames || 0,
        ac = host.runtime.ac;
      set({
        fps: (((n - frames) * 1000) / (now - last)).toFixed(1),
        gpu: r.gpu == null ? "—" : r.gpu + "%",
        mem: r.vram ? r.vram.map((v) => v.toFixed(1)).join("/") + " GB" : "—",
        hz: r.displayHz ? Math.round(r.displayHz) + " Hz" : "—",
        cpu: r.cpu == null ? "—" : r.cpu.toFixed(0) + "%",
        ram: r.ram.toFixed(1) + "/" + r.total.toFixed(0) + " GB",
        engine: host.runtime.backend || "Canvas 2D",
        audio: ac
          ? (ac.sampleRate / 1000).toFixed(1) +
            " kHz / " +
            (host.runtime.stereo?.block ?? "—")
          : "Idle",
      });
      frames = n;
      last = now;
    };
    const id = setInterval(() => void poll().catch(() => {}), 500);
    return () => {
      done = true;
      clearInterval(id);
    };
  }, []);
  const modes = [
    "Performance",
    "Composition",
    "Output mapping",
    "Effects",
    "Presets",
    "Audio",
  ];
  function select(m: string) {
    tab("mode", m);
    if (m === "Output mapping") host.command("settings");
    if (m === "Effects") {
      tab("right", "Effects");
      tab("browser", "Effects");
    }
    if (m === "Presets") tab("browser", "Sources");
    if (m === "Audio") tab("left", "Audio");
    if (m === "Composition") {
      tab("left", "Composition");
      tab("right", "Clip");
      tab("browser", "Files");
    }
    if (m === "Performance") {
      tab("left", "Layer");
      tab("browser", "Record");
    }
  }
  return (
    <div className="header">
      <div className="brand">
        <BrandPrismIcon />
        <b>
          STAGEWORKS <em>STUDIO</em>
        </b>
        <small>1.3.0</small>
      </div>
      <nav>
        {modes.map((m) => (
          <button onClick={() => select(m)} aria-pressed={m === mode} key={m}>
            {m}
          </button>
        ))}
      </nav>
      <aside className="stats">
        <b>{tele.fps} FPS</b>
        <span className="optional">
          MASTER {Math.round(snap.show.master * 100)}%
        </span>
        <span>CPU {tele.cpu}</span>
        <span title="Active program compositor">{tele.engine}</span>
        <span className="optional">GPU {tele.gpu}</span>
        <span className="optional">VRAM {tele.mem}</span>
        <span className="optional">RAM {tele.ram}</span>
        <span className="optional">AUDIO {tele.audio}</span>
        <span>
          {snap.show.width}×{(snap.show.width * 9) / 16} · {tele.hz}
        </span>
      </aside>
    </div>
  );
}
export function Footer() {
  const s = useDesk((x) => x.snap);
  const [clock, set] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => set(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <footer>
      <img src="assets/lenlu.svg" alt="Lenlu Groups" />
      <span>A digital product by Lenlu Groups · Developed by Arunesh</span>
      <i />
      <span className="message" role="status">
        {s.status}
      </span>
      <b>
        {s.rec
          ? "● RECORDING"
          : s.black
            ? "BLACKOUT"
            : s.output
              ? "● OUTPUT LIVE"
              : "LOCAL PROGRAM"}
      </b>
      <time>{clock.toLocaleTimeString("en-GB")}</time>
    </footer>
  );
}
