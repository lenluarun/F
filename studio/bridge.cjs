const { contextBridge, ipcRenderer } = require("electron");
if (location.pathname.endsWith("/index.html")) {
  const api = {};
  for (const name of [
    "update",
    "remote",
    "remoteState",
    "adapters",
    "pick",
    "browse",
    "mediaAction",
    "plugins",
    "samples",
    "telemetry",
    "interfaces",
    "lighting",
    "pixels",
    "control",
    "controlState",
    "audioInput",
    "camera",
    "load",
    "save",
    "snapshot",
    "target",
    "displays",
    "osc",
    "dirty",
  ])
    api[name] = (...args) => ipcRenderer.invoke(name, ...args);
  api.onUpdateProgress = (fn) =>
    ipcRenderer.on("update-progress", (_, bytes, total) => fn(bytes, total));
  api.onRemote = (fn) => ipcRenderer.on("remote-command", (_e, c) => fn(c));
  api.onCommand = (fn) => ipcRenderer.on("stage-command", (_e, c) => fn(c));
  api.onLevels = (fn) =>
    ipcRenderer.on("lighting-levels", (_e, levels) => fn(levels));
  api.onLightingError = (fn) =>
    ipcRenderer.on("lighting-error", (_e, msg) => fn(msg));
  api.onOSC = (fn) => ipcRenderer.on("osc", (_e, a, v) => fn(a, v));
  api.onOSCError = (fn) => ipcRenderer.on("osc-error", (_e, v) => fn(v));
  api.onProjectorClosed = (fn) =>
    ipcRenderer.on("projector-closed", (_e, id) => fn(id));
  api.onOutputClosed = (fn) => ipcRenderer.on("output-closed", () => fn());
  contextBridge.exposeInMainWorld("stage", api);
}
