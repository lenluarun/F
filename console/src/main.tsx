import { clipMenu, swatches } from "./components/ClipMenu";
import React from "react";
import { createRoot } from "react-dom/client";
import styles from "./desk.css?inline";
import { host } from "./model";
import { Menu, Header, Footer, menus, disabled } from "./components/Header";
import { Deck } from "./components/Deck";
import { Transport } from "./components/Transport";
import { Monitors } from "./components/Monitors";
import { LeftInspector, RightInspector } from "./components/Inspectors";
import { Browser } from "./components/Browser";
import { GpuMixer } from "./engine/GpuMixer";
import { VideoFrames } from "./engine/VideoFrames";
function Desk() {
  return (
    <div
      className="desk"
      data-os={navigator.platform.startsWith("Mac") ? "mac" : "other"}
    >
      <Menu />
      <Header />
      <Deck />
      <Transport />
      <div className="dock">
        <Monitors />
        <LeftInspector />
        <RightInspector />
        <Browser />
      </div>
      <Footer />
    </div>
  );
}
const shadow = document
  .getElementById("studio-root")!
  .attachShadow({ mode: "open" });
const style = document.createElement("style");
style.textContent = styles;
shadow.appendChild(style);
const root = document.createElement("div");
shadow.appendChild(root);
createRoot(root).render(<Desk />);
document.body.classList.add("studio-mode");

let request = 0;
host.runtime.configureGPU = async (mode, codec) => {
  const id = ++request;
  const m = host.runtime;
  localStorage.setItem("codec", codec ? "on" : "off");
  m.openFrames =
    codec && typeof VideoDecoder !== "undefined"
      ? (url) => new VideoFrames(url)
      : undefined;
  localStorage.setItem("gpu", "off");
  const old = m.gpu as GpuMixer | null;
  m.gpu = null;
  old?.dispose();
  m.gpuError = "Canvas 2D";
  if (mode === "off") return;
  let timer = 0;
  try {
    const opening = GpuMixer.open(
      mode === "auto" ? undefined : (mode as GPUPowerPreference),
    );
    const gpu = await Promise.race([
      opening,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          void opening.then(
            (g) => g?.dispose(),
            () => {},
          );
          reject(Error("Adapter initialization timed out"));
        }, 8000);
      }),
    ]);
    if (id !== request) {
      gpu?.dispose();
      return;
    }
    if (gpu) localStorage.setItem("gpu", mode);
    m.gpu = gpu;
    m.gpuError = gpu ? undefined : "Adapter unavailable · using Canvas 2D";
  } catch (err) {
    if (id === request) m.gpuError = "Canvas 2D · " + String(err);
  } finally {
    clearTimeout(timer);
  }
};
void host.runtime.configureGPU(
  localStorage.getItem("gpu") || "off",
  localStorage.getItem("codec") === "on",
);
const popup = document.createElement("div");
popup.className = "drop context";
function dismiss() {
  popup.remove();
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!e.composedPath().includes(popup)) dismiss();
  },
  true,
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") dismiss();
});
window.addEventListener("blur", dismiss);
shadow.addEventListener("contextmenu", (event) => {
  const e = event as MouseEvent,
    x = e.target as HTMLElement;
  if (x.matches("input:not([type=range]),textarea,[contenteditable]")) return;
  e.preventDefault();
  dismiss();
  const track = x.closest<HTMLElement>(".track"),
    col = x.closest<HTMLElement>("[data-col]"),
    asset = x.closest<HTMLElement>(".asset");
  const snap = host.snapshot();
  if (track || col)
    host.choose(
      Number(track?.dataset.row ?? snap.li),
      Number(col?.dataset.col ?? snap.si),
      false,
    );
  const panels = [...shadow.querySelectorAll(".dock>section")];
  const group = x.closest(".cell")
    ? "Clip"
    : track
      ? "Layer"
      : col
        ? "Column"
        : x.closest(".deckTitle")
          ? "Deck"
          : x.closest(".monitors")
            ? "Output"
            : panels[2]?.contains(x)
              ? "Clip"
              : panels[1]?.contains(x)
                ? "Layer"
                : x.closest(".transport")
                  ? "Composition"
                  : x.closest(".menuItem")?.querySelector("button")
                      ?.textContent || "View";
  host.clipboardScope = ["Deck", "Layer", "Column", "Group"].includes(group)
    ? group
    : "Clip";
  const items: Record<string, () => void> = {};
  if (x instanceof HTMLInputElement) {
    if (x.type === "range")
      for (const [label, n] of [
        ["Minimum", +x.min],
        ["Center", (+x.max + +x.min) / 2],
        ["Maximum", +x.max],
      ] as const)
        items[label] = () => {
          Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            "value",
          )!.set!.call(x, String(n));
          x.dispatchEvent(new Event("input", { bubbles: true }));
        };
    else
      for (const op of ["SelectAll", "Cut", "Copy", "Paste"])
        items["Text · " + op] = () => {
          x.focus();
          document.execCommand(op.toLowerCase());
        };
  }
  if (asset) {
    if (asset.dataset.id)
      items["Convert media…"] = () =>
        void host.mediaAction("convert", asset.dataset.id);
    items["Select media"] = () => asset.click();
    items["Launch in selected slot"] = () =>
      asset.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  }
  if (x.closest(".library"))
    items["Import media…"] = () => void host.importLibrary();
  if (x.closest(".transport"))
    for (const k of ["play", "pause", "stop", "next"] as const)
      items["Transport · " + k] = () => host.transport(k);
  if (x.closest(".monitors"))
    items["Preview and trim…"] = () => host.command("previewClip");
  if (x.closest(".screen"))
    items["Enlarge monitor"] = () =>
      void x.closest(".screen")!.requestFullscreen();
  Object.assign(items, menus[group], {
    "Workspace & preview…": () => host.command("workspace"),
    "User manual…": () => host.command("manual"),
  });
  popup.replaceChildren();
  popup.setAttribute("role", "menu");
  if (group === "Clip")
    clipMenu(
      popup,
      dismiss,
      shadow.querySelectorAll<HTMLCanvasElement>(".monitors canvas")[1],
    );
  for (const [label, fn] of Object.entries(items)) {
    const b = document.createElement("button");
    b.textContent = label;
    b.disabled = disabled(label);
    b.onclick = () => {
      dismiss();
      fn();
    };
    popup.append(b);
  }
  if (group === "Clip" && host.snapshot().selected) swatches(popup, dismiss);
  shadow.append(popup);
  popup.style.left =
    Math.max(0, Math.min(innerWidth - popup.offsetWidth - 4, e.clientX)) + "px";
  popup.style.top =
    Math.max(0, Math.min(innerHeight - popup.offsetHeight - 4, e.clientY)) +
    "px";
  popup.scrollTop = 0;
});
