const { contextBridge, ipcRenderer, webUtils } = require("electron");
contextBridge.exposeInMainWorld("tool", {
  call: (name, data) => {
    if (name !== "drop") return ipcRenderer.invoke("converter", name, data);
  },
  drop: (files) =>
    ipcRenderer.invoke(
      "converter",
      "drop",
      files.map((f) => webUtils.getPathForFile(f)),
    ),
  progress: (fn) => ipcRenderer.on("progress", (_, n) => fn(n)),
  incoming: (fn) => ipcRenderer.on("incoming", (_, items) => fn(items)),
});
