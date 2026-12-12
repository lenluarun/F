"use strict";
const { BrowserWindow, dialog, ipcMain, shell, app } = require("electron");
const { pathToFileURL } = require("node:url");
const path = require("node:path"),
  fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { createWriteStream } = require("node:fs");
const { probe, convert } = require("./conversion.cjs");

function converter(register, sources) {
  const url = pathToFileURL(path.join(__dirname, "converter.html")).href;
  let win, folder, active, preview, cache;
  const files = new Map(),
    outputs = new Set(),
    proxies = new Map();
  const add = (paths) =>
    paths.map((file) => {
      if (!path.isAbsolute(file) || /^[\\/]{2}/.test(file))
        throw Error("Choose a local file.");
      const id = randomUUID();
      files.set(id, file);
      return { id, name: path.basename(file) };
    });
  function open(file) {
    if (win) {
      win.show();
      if (file) win.webContents.send("incoming", add([file]));
      return;
    }
    win = new BrowserWindow({
      width: 1140,
      height: 780,
      minWidth: 900,
      minHeight: 640,
      backgroundColor: "#1e1e1e",
      autoHideMenuBar: true,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        preload: path.join(__dirname, "converter-preload.cjs"),
      },
    });
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.on("close", (e) => {
      if (
        active &&
        dialog.showMessageBoxSync(win, {
          message: "Cancel the current job and close Converter?",
          buttons: ["Keep working", "Cancel job"],
          cancelId: 0,
        }) === 0
      )
        e.preventDefault();
    });
    win.on("closed", () => {
      win = null;
      active?.abort();
      preview?.abort();
      files.clear();
      outputs.clear();
      folder = undefined;
      for (const id of proxies.values()) sources.delete(id);
      proxies.clear();
      if (cache)
        fs.rm(cache, { recursive: true, force: true, maxRetries: 3 }).catch(
          () => {},
        );
      cache = undefined;
    });
    win.loadURL(url).then(() => {
      if (win && file) win.webContents.send("incoming", add([file]));
    });
  }
  ipcMain.handle("converter", async (event, method, data) => {
    if (event.sender !== win?.webContents || event.senderFrame?.url !== url)
      throw Error("Converter required.");
    const source = (id) => {
      if (!files.has(id)) throw Error("Missing input");
      return files.get(id);
    };
    if (method === "pick" || method === "folder") {
      const r = await dialog.showOpenDialog(win, {
        properties:
          method === "pick"
            ? ["openFile", "multiSelections"]
            : ["openDirectory"],
      });
      if (method === "folder") {
        if (!r.canceled) folder = r.filePaths[0];
        return folder;
      }
      return add(r.filePaths);
    }
    if (method === "reset") {
      folder = undefined;
      return;
    }
    if (method === "drop") return add(data);
    if (method === "reveal" && outputs.has(data))
      return shell.showItemInFolder(data);
    if (method === "footage")
      return shell.openExternal("https://resolume.com/footage");
    if (method === "cancel") {
      active?.abort();
      return;
    }
    if (method === "probe") return probe(source(data));
    if (method === "stopPreview") {
      preview?.abort();
      return;
    }
    if (method === "direct") {
      const file = source(data);
      return /\.(webm|mp4|m4v|mkv|ogg)$/i.test(file) ? register(file).id : null;
    }
    if (method === "preview") {
      preview?.abort();
      if (proxies.has(data)) return proxies.get(data);
      const controller = (preview = new AbortController());
      cache ??= await fs.mkdtemp(
        path.join(app.getPath("temp"), "stage-preview-"),
      );
      const input = source(data),
        info = await probe(input, controller.signal);
      const width = Math.min(info.width, 640),
        height = Math.max(
          2,
          2 * Math.round((width * info.height) / info.width / 2),
        );
      const temp = await convert(
        [input],
        cache,
        { format: "stage", width, height, fps: 24, start: 0, end: 0, still: 5 },
        controller.signal,
        undefined,
        true,
      );
      controller.signal.throwIfAborted();
      const id = register(temp).id;
      proxies.set(data, id);
      return id;
    }
    if (active) throw Error("A conversion is already running.");
    const controller = (active = new AbortController()),
      signal = controller.signal;
    const progress = (n) => {
      if (!event.sender.isDestroyed()) event.sender.send("progress", n);
    };
    try {
      let output;
      if (method === "pack") {
        if (!folder) throw Error("Choose a destination for footage first.");
        const address = new URL(data);
        if (
          address.protocol !== "https:" ||
          !/(^|\.)resolume\.com$/i.test(address.hostname) ||
          address.port ||
          address.username ||
          address.password
        )
          throw Error("Use a direct HTTPS link from resolume.com.");
        const r = await fetch(address, { signal, redirect: "error" });
        if (!r.ok) throw Error("Download failed · " + r.status);
        const size = Number(r.headers.get("content-length"));
        const tmp = path.join(folder, randomUUID() + ".part");
        output = path.join(folder, "Footage-" + randomUUID() + ".zip");
        let bytes = 0;
        try {
          await pipeline(
            r.body,
            async function* (stream) {
              for await (const chunk of stream) {
                bytes += chunk.length;
                if (size) progress((100 * bytes) / size);
                yield chunk;
              }
            },
            createWriteStream(tmp, { flags: "wx" }),
            { signal },
          );
          const handle = await fs.open(tmp, "r");
          try {
            if (
              (await handle.read(Buffer.alloc(4))).buffer.readUInt32LE() !==
              0x04034b50
            )
              throw Error("Expected a ZIP footage pack.");
          } finally {
            await handle.close();
          }
          await fs.rename(tmp, output);
        } finally {
          await fs.rm(tmp, { force: true });
        }
      } else if (method === "convert")
        output = await convert(
          data.ids.map(source),
          folder,
          data.options,
          signal,
          progress,
        );
      else throw Error("Invalid action.");
      outputs.add(output);
      return output;
    } finally {
      active = null;
    }
  });
  return open;
}
module.exports = converter;
