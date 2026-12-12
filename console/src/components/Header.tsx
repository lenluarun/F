import { useEffect, useRef, useState } from "react";
import { host, tab, useDesk } from "../model";
import { BrandPrismIcon } from "../assets/icons";
const menus: Record<string, Record<string, () => void>> = {
  Stageworks: {
    "Performance tools and notes…": () => host.command("performanceTools"),
    "Save show": () => host.command("save"),
    "Open show…": () => host.command("open"),
    "Classic desk": host.classic,
  },
  Composition: {
    "Effect chain…": () => host.command("effectChain"),
    "New show": () => host.command("newShow"),
    "Save show": () => host.command("save"),
    "Collect show and media…": () => host.command("collect"),
  },
  Deck: {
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
    "Add layer": () => host.command("add"),
    "Move up": () => host.command("layerUp"),
    "Move down": () => host.command("layerDown"),
    "Remove layer…": () => host.command("remove"),
  },
  Column: {
    "Launch selected column": () => host.column(host.snapshot().si),
    "Next column": () => host.transport("next"),
  },
  Clip: {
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
    "Classic desk": host.classic,
  },
  Help: { "Quick guide": () => host.command("guide") },
};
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
            onClick={() => set(open === name ? "" : name)}
          >
            {name}
          </button>
          {open === name && (
            <div className="drop">
              {Object.entries(items).map(([label, fn]) => (
                <button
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
        <small>1.1.0</small>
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
      <span>A digital product by Lenlu Groups</span>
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
