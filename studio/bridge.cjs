const { contextBridge, ipcRenderer } = require("electron");
if (location.pathname.endsWith("/index.html")) {
  const api = {};
  for (const name of [
    "pick",
    "load",
    "save",
    "snapshot",
    "target",
    "displays",
    "osc",
    "dirty",
  ])
    api[name] = (...args) => ipcRenderer.invoke(name, ...args);
  api.onOSC = (fn) => ipcRenderer.on("osc", (_e, a, v) => fn(a, v));
  api.onOSCError = (fn) => ipcRenderer.on("osc-error", (_e, v) => fn(v));
  api.onOutputClosed = (fn) => ipcRenderer.on("output-closed", () => fn());
  contextBridge.exposeInMainWorld("stage", api);
}
