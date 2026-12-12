const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  screen,
  session,
  protocol,
} = require("electron");
const fs = require("node:fs"),
  fsp = fs.promises,
  path = require("node:path"),
  crypto = require("node:crypto");
const { Readable } = require("node:stream");
const dgram = require("node:dgram");
const { Lighting, localInterfaces } = require("./artnet.cjs");
const lighting = new Lighting((event, ...args) =>
  desk?.webContents.send(event, ...args),
);
const { pathToFileURL } = require("node:url");
const types = {
  avi: "video/x-msvideo",
  mkv: "video/x-matroska",
  mxf: "video/mxf",
  mpeg: "video/mpeg",
  mpg: "video/mpeg",
  flac: "audio/flac",
  bmp: "image/bmp",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  m4v: "video/mp4",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  wav: "audio/wav",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
};
const sources = new Map(),
  ids = new Map();
let desk,
  output,
  osc,
  screenId,
  dirty = false,
  capturePending = false,
  quitting = false,
  audioInputs = false,
  videoInputs = false;
const deskURL = pathToFileURL(path.join(__dirname, "index.html")).href;
const stageURL = pathToFileURL(path.join(__dirname, "output.html")).href;
protocol.registerSchemesAsPrivileged([
  {
    scheme: "stage-media",
    privileges: {
      standard: true,
      secure: true,
      stream: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
function localPath(p) {
  return typeof p === "string" && !/^[\\/]{2}/.test(p) && !p.includes("\0");
}
function register(file) {
  if (!localPath(file) || !path.isAbsolute(file))
    throw Error("Choose media on a local drive.");
  file = path.normalize(file);
  const ext = path.extname(file).slice(1).toLowerCase();
  if (!Object.hasOwn(types, ext)) throw Error("Unsupported media extension.");
  let id = ids.get(file);
  if (!id) {
    id = crypto.randomUUID();
    ids.set(file, id);
    sources.set(id, { file, type: types[ext] });
  }
  return {
    kind: types[ext].split("/")[0],
    name: path.basename(file),
    file,
    id,
  };
}
function trusted(channel, fn) {
  ipcMain.handle(channel, async (e, ...args) => {
    if (e.sender !== desk?.webContents || e.senderFrame?.url !== deskURL)
      throw Error("Controller window required.");
    return fn(...args);
  });
}
function safeWindow(w, allowedURL) {
  w.webContents.on("will-navigate", (e, url) => {
    if ((e.url || url) !== allowedURL) e.preventDefault();
  });
  w.webContents.on("will-attach-webview", (e) => e.preventDefault());
}
function displays() {
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: d.label || "Display " + (i + 1),
    width: d.size.width,
    height: d.size.height,
  }));
}
const projectors = new Map();
function bounds() {
  return (
    screen.getAllDisplays().find((d) => d.id === screenId) ||
    screen.getPrimaryDisplay()
  ).bounds;
}
function stopOSC() {
  if (osc) {
    osc.removeAllListeners("message");
    osc.close();
    osc = null;
  }
}
function paddedString(buf, start) {
  const end = buf.indexOf(0, start);
  if (end < start) return null;
  return { value: buf.toString("ascii", start, end), next: (end + 4) & ~3 };
}
function listenOSC(port) {
  stopOSC();
  if (!port) return false;
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw Error("Use a port from 1024 to 65535.");
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    osc = socket;
    socket.on("error", (err) => {
      if (osc === socket) stopOSC();
      reject(err);
      desk?.webContents.send("osc-error", err.message);
    });
    socket.on("message", (packet) => {
      if (packet.length > 128) return;
      const addr = paddedString(packet, 0);
      if (!addr) return;
      const tag = paddedString(packet, addr.next);
      if (
        !tag ||
        tag.next + 4 !== packet.length ||
        ![",i", ",f"].includes(tag.value)
      )
        return;
      if (!/^\/stage\/(column|blackout|master)$/.test(addr.value)) return;
      let value =
        tag.value === ",i"
          ? packet.readInt32BE(tag.next)
          : packet.readFloatBE(tag.next);
      if (Number.isFinite(value))
        desk?.webContents.send("osc", addr.value, value);
    });
    socket.bind(port, "127.0.0.1", () => resolve(true));
  });
}
async function mediaResponse(req) {
  const source = sources.get(new URL(req.url).hostname);
  if (!source) return new Response(null, { status: 404 });
  try {
    const stat = await fsp.stat(source.file);
    if (!stat.isFile()) throw Error();
    let start = 0,
      end = stat.size - 1,
      status = 200;
    const headers = {
      "Content-Type": source.type,
      "Accept-Ranges": "bytes",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers":
        "Content-Range, Accept-Ranges, Content-Length",
    };
    const range = req.headers.get("range");
    if (range) {
      const m = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!m || Number(m[1]) > end || (m[2] && Number(m[2]) < Number(m[1])))
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": "bytes */" + stat.size },
        });
      start = Number(m[1]);
      if (m[2]) end = Math.min(end, Number(m[2]));
      status = 206;
      headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
    }
    headers["Content-Length"] = String(end - start + 1);
    const body =
      req.method === "HEAD" || !stat.size
        ? null
        : Readable.toWeb(fs.createReadStream(source.file, { start, end }));
    return new Response(body, { status, headers });
  } catch {
    return new Response(null, { status: 404 });
  }
}
function clipProperties(c) {
  return Object.fromEntries(
    [
      "label",
      "color",
      "snap",
      "ignore",
      "fader",
      "persistent",
      "thumbnail",
      "target",
      "trigger",
      "transport",
      "stripAudio",
      "stripVideo",
      "chain",
      "filters",
    ].map((key) => [key, c[key]]),
  );
}
function rewriteShow(input, fn) {
  if (
    !input ||
    input.version !== 1 ||
    !Array.isArray(input.layers) ||
    input.layers.length < 1 ||
    input.layers.length > 8
  )
    throw Error("Unsupported or damaged Stageworks show.");
  const bankCount = input.banks === undefined ? 1 : input.banks?.length;
  if (!Number.isInteger(bankCount) || bankCount < 1 || bankCount > 16)
    throw Error("Invalid deck count.");
  for (const layer of input.layers) {
    if (
      !Array.isArray(layer.clips) ||
      ![8 * bankCount, 10 * bankCount].includes(layer.clips.length)
    )
      throw Error("Invalid clip deck.");
    layer.clips = layer.clips.map((c) => (c && c.file ? fn(c) : c));
  }
  return input;
}
async function atomicSave(target, data) {
  const tmp = target + "." + crypto.randomUUID() + ".tmp";
  try {
    await fsp.writeFile(tmp, data, { flag: "wx" });
    await fsp.rename(tmp, target);
  } finally {
    await fsp.rm(tmp, { force: true });
  }
}
for (const flag of [
  "disable-renderer-backgrounding",
  "disable-background-timer-throttling",
  "disable-backgrounding-occluded-windows",
])
  app.commandLine.appendSwitch(flag);
app.whenReady().then(() => {
  protocol.handle("stage-media", mediaResponse);
  const openConverter = require("./converter.cjs")(register, sources);
  if (process.argv.includes("--converter")) {
    openConverter();
    return;
  }
  const blocker = require("electron").powerSaveBlocker;
  const awake = blocker.start("prevent-app-suspension");
  const network = require("./remote.cjs").remote(
    app.getPath("userData"),
    localInterfaces,
    (c) => desk?.webContents.send("remote-command", c),
  );
  trusted("remote", (action, options) => network.manage(action, options));
  trusted("remoteState", (data) => network.update(data));
  trusted("adapters", async () =>
    (await app.getGPUInfo("basic")).gpuDevice.map((d) =>
      [
        d.active ? "Active" : "Available",
        d.vendorString,
        d.deviceString ||
          (d.vendorId || d.deviceId
            ? [d.vendorId, d.deviceId]
                .map((x) => Number(x).toString(16))
                .join(":")
            : "No physical adapter identified"),
      ]
        .filter(Boolean)
        .join(" · "),
    ),
  );

  session.defaultSession.setPermissionRequestHandler((wc, p, cb, details) => {
    const camera =
      p === "media" &&
      details.mediaTypes?.length &&
      details.mediaTypes.every(
        (t) => (t === "video" && videoInputs) || (t === "audio" && audioInputs),
      );
    cb(wc === desk?.webContents && (p === "midi" || !!camera));
  });
  session.defaultSession.setPermissionCheckHandler(
    (wc, p, origin, details) =>
      wc === desk?.webContents &&
      (p === "midi" ||
        (p === "media" &&
          (details.mediaType === "audio" ? audioInputs : videoInputs))),
  );
  desk = new BrowserWindow({
    title: "Lenlu Stageworks",
    ...(process.platform === "win32"
      ? {
          titleBarStyle: "hidden",
          titleBarOverlay: {
            color: "#11151c",
            symbolColor: "#b8c4d3",
            height: 24,
          },
        }
      : process.platform === "darwin"
        ? { titleBarStyle: "hiddenInset" }
        : {}),
    width: 1920,
    height: 1080,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: "#111318",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "assets/Stageworks.ico"),
    webPreferences: {
      preload: path.join(__dirname, "bridge.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  safeWindow(desk, deskURL);
  require("./update.cjs").updater(
    trusted,
    desk,
    () =>
      !dirty && !capturePending && BrowserWindow.getAllWindows().length === 1,
  );
  require("./library.cjs")(
    trusted,
    desk,
    register,
    sources,
    types,
    openConverter,
  );
  desk.webContents.on("context-menu", (_e, p) => {
    const { Menu } = require("electron");
    if (p.isEditable)
      Menu.buildFromTemplate(
        ["undo", "redo", "cut", "copy", "paste", "selectAll"].map((role) => ({
          role,
        })),
      ).popup({ window: desk });
    else if (p.selectionText)
      Menu.buildFromTemplate([{ role: "copy" }, { role: "selectAll" }]).popup({
        window: desk,
      });
  });
  desk.webContents.setWindowOpenHandler(({ url, frameName }) => {
    const additional = frameName.startsWith("projector-");
    const target =
      additional &&
      screen.getAllDisplays().find((d) => d.id === Number(frameName.slice(10)));
    return url === stageURL &&
      (additional
        ? target &&
          !projectors.has(target.id) &&
          target.id !== (screenId ?? screen.getPrimaryDisplay().id)
        : !output)
      ? {
          action: "allow",
          overrideBrowserWindowOptions: {
            ...(target ? target.bounds : bounds()),
            fullscreen: true,
            frame: false,
            autoHideMenuBar: true,
            backgroundColor: "#000000",
            webPreferences: {
              sandbox: true,
              contextIsolation: true,
              nodeIntegration: false,
              backgroundThrottling: false,
            },
          },
        }
      : { action: "deny" };
  });
  screen.on("display-removed", (_e, d) => {
    projectors.get(d.id)?.close();
    if (screenId === d.id) {
      output?.close();
      screenId = undefined;
    }
  });
  desk.webContents.on("did-create-window", (w, { frameName }) => {
    const extra = frameName.startsWith("projector-"),
      id = Number(frameName.slice(10));
    if (
      screen.getDisplayMatching(w.getBounds()).id !==
      screen.getDisplayMatching(desk.getBounds()).id
    )
      w.setAlwaysOnTop(true);
    if (extra) projectors.set(id, w);
    else output = w;
    safeWindow(w, stageURL);
    w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    w.on("closed", () => {
      if (extra) {
        projectors.delete(id);
        desk?.webContents.send("projector-closed", id);
        return;
      }
      output = null;
      desk?.webContents.send("output-closed");
    });
    w.webContents.on("before-input-event", (e, key) => {
      if (
        key.type === "keyDown" &&
        (key.key === "Escape" ||
          (key.control && key.shift && key.code === "KeyD"))
      ) {
        if (key.code === "KeyD") {
          for (const other of projectors.values()) other.close();
          output?.close();
        } else w.close();
      }
    });
  });
  trusted("pick", async () => {
    const r = await dialog.showOpenDialog(desk, {
      title: "Import clips",
      properties: ["openFile", "multiSelections"],
      filters: [
        { name: "Video, image or audio", extensions: Object.keys(types) },
      ],
    });
    return r.canceled ? [] : r.filePaths.map(register);
  });
  trusted("save", async (show, collect) => {
    const r = await dialog.showSaveDialog(desk, {
      title: collect ? "Collect show and media" : "Save show",
      defaultPath: "Performance.stageworks",
      filters: [{ name: "Stageworks show", extensions: ["stageworks"] }],
    });
    if (r.canceled) return null;
    const parent = path.dirname(r.filePath),
      copied = new Map();
    let mediaDir;
    try {
      if (collect)
        mediaDir = await fsp.mkdtemp(path.join(parent, "Stageworks-media-"));
      if (collect)
        for (const l of show.layers)
          for (const c of l.clips) {
            if (!c?.file || copied.has(c.file)) continue;
            if (!ids.has(c.file)) throw Error("Unregistered media reference.");
            const dst = path.join(
              mediaDir,
              String(copied.size + 1) + "-" + path.basename(c.file),
            );
            await fsp.copyFile(c.file, dst);
            copied.set(c.file, dst);
          }
      rewriteShow(show, (c) => {
        if (!ids.has(c.file)) throw Error("Unregistered media reference.");
        return {
          file: path.relative(parent, copied.get(c.file) || c.file),
          ...clipProperties(c),
          params: c.params,
          cues: c.cues,
          ltc: c.ltc,
          inPoint: c.inPoint,
          outPoint: c.outPoint,
        };
      });
      await atomicSave(r.filePath, JSON.stringify(show, null, 2));
      return path.basename(r.filePath);
    } catch (e) {
      if (mediaDir) await fsp.rm(mediaDir, { recursive: true, force: true });
      throw e;
    }
  });
  trusted("load", async () => {
    const r = await dialog.showOpenDialog(desk, {
      filters: [{ name: "Stageworks show", extensions: ["stageworks"] }],
    });
    if (r.canceled) return null;
    const file = r.filePaths[0];
    if ((await fsp.stat(file)).size > 2 * 1024 * 1024)
      throw Error("Show file exceeds 2 MiB.");
    const show = rewriteShow(
      JSON.parse(await fsp.readFile(file, "utf8")),
      (c) => {
        if (!localPath(c.file)) throw Error("Invalid media path.");
        return {
          ...register(path.resolve(path.dirname(file), c.file)),
          ...clipProperties(c),
          params: c.params,
          cues: c.cues,
          ltc: c.ltc,
          inPoint: c.inPoint,
          outPoint: c.outPoint,
        };
      },
    );
    return { name: path.basename(file), show };
  });
  trusted("snapshot", async (data, video) => {
    if (!(data instanceof Uint8Array) || data.byteLength > 270 * 1024 * 1024)
      throw Error("Capture too large.");
    const ext = video ? "webm" : "png";
    const r = await dialog.showSaveDialog(desk, {
      defaultPath: "Stageworks-" + Date.now() + "." + ext,
      filters: [{ name: "Performance capture", extensions: [ext] }],
    });
    if (r.canceled) return false;
    await atomicSave(r.filePath, data);
    return true;
  });
  trusted("displays", () => ({
    list: displays(),
    selected: screenId ?? screen.getPrimaryDisplay().id,
  }));
  trusted("target", (id) => {
    if (projectors.has(id))
      throw Error("Close the additional output on this screen first.");
    screenId = id;
    if (output) {
      output.setFullScreen(false);
      output.setBounds(bounds());
      output.setFullScreen(true);
    }
  });
  trusted("audioInput", (value) => (audioInputs = value === true));
  trusted("camera", (value) => {
    videoInputs = value === true;
    return videoInputs;
  });
  let control;
  trusted("control", async (enabled) => {
    control?.close();
    control = null;
    if (!enabled) return null;
    control = await require("./control.cjs").listen((command) =>
      desk?.webContents.send("stage-command", command),
    );
    return { token: control.token, port: control.port };
  });
  trusted("controlState", (data) => control?.update(data));
  trusted("samples", async () => {
    const dir = path.join(__dirname, "samples");
    return (await fsp.readdir(dir))
      .filter((n) => /\.(wav|png|webm)$/i.test(n))
      .sort()
      .map((n) => register(path.join(dir, n)));
  });
  trusted("telemetry", () => ({
    ...require("./telemetry.cjs").sample(),
    displayHz: (
      screen.getAllDisplays().find((d) => d.id === screenId) ||
      screen.getPrimaryDisplay()
    ).displayFrequency,
  }));
  trusted("interfaces", localInterfaces);
  trusted("lighting", (config) => lighting.configure(config));
  trusted("pixels", (rgb) => lighting.pixels(rgb));
  trusted("osc", listenOSC);
  trusted("dirty", (value, capture) => {
    capturePending = Boolean(capture);
    dirty = Boolean(value);
  });
  desk.on("close", (e) => {
    if (
      (dirty || capturePending) &&
      !quitting &&
      dialog.showMessageBoxSync(desk, {
        type: "question",
        message: capturePending
          ? "Close and discard the current recording and any unsaved show changes?"
          : "Close without saving this show?",
        buttons: ["Keep working", "Discard changes"],
        defaultId: 0,
        cancelId: 0,
      }) === 0
    ) {
      e.preventDefault();
      return;
    }
    quitting = true;
    for (const w of projectors.values()) w.close();
    output?.close();
  });
  desk.on("closed", () => {
    network.close();
    blocker.stop(awake);
    control?.close();
    desk = null;
    lighting.close();
    stopOSC();
  });
  desk.loadURL(deskURL);
});
app.on("window-all-closed", () => app.quit());
