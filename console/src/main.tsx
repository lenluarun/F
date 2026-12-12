import React from "react";
import { createRoot } from "react-dom/client";
import styles from "./desk.css?inline";
import { host } from "./model";
import { Menu, Header, Footer } from "./components/Header";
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
if (typeof VideoDecoder !== "undefined")
  host.runtime.openFrames = (url) => new VideoFrames(url);
host.runtime.gpuError = "Starting adapter";
void GpuMixer.open()
  .then((g) => {
    host.runtime.gpu = g;
    host.runtime.gpuError = g ? undefined : "Adapter unavailable";
  })
  .catch((error) => {
    console.warn("WebGPU initialization failed", error);
    host.runtime.gpu = null;
    host.runtime.gpuError = String(error);
  });
