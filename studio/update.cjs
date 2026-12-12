"use strict";
const path = require("node:path");
const { createHash } = require("node:crypto");
const fs = require("node:fs/promises");
const { createWriteStream } = require("node:fs");
const { pipeline } = require("node:stream/promises");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const repository = "https://api.github.com/repos/lenluarun/stageworks/releases";
function version(tag) {
  const match =
    /^(?:stageworks-)?v?(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+[\w.-]+)?$/.exec(
      tag,
    );
  if (!match) throw Error("Unrecognized release version.");
  return [+match[1], +match[2], +match[3], match[4]];
}
function compare(a, b) {
  const x = version(a),
    y = version(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  if (!x[3] || !y[3]) return Number(!!y[3]) - Number(!!x[3]);
  const l = x[3].split("."),
    r = y[3].split(".");
  for (let i = 0; i < Math.max(l.length, r.length); i++) {
    if (l[i] === r[i]) continue;
    if (!l[i] || !r[i]) return l.length - r.length;
    const n = /^\d+$/.test(l[i]),
      m = /^\d+$/.test(r[i]);
    if (n && m) return +l[i] - +r[i];
    if (n !== m) return n ? -1 : 1;
    return l[i] < r[i] ? -1 : 1;
  }
  return 0;
}
function matchAsset(assets, platform = process.platform, arch = process.arch) {
  const formats = {
    win32: [/setup.*\.exe$/i, /\.msi$/i],
    darwin: [/\.zip$/i, /\.dmg$/i],
    linux: [/\.tar\.gz$/i, /\.AppImage$/i, /\.deb$/i],
  };
  const eligible = assets.filter(
    (a) =>
      /stageworks/i.test(a.name) &&
      /^[a-zA-Z0-9 ._()+-]+$/.test(a.name) &&
      !/source/i.test(a.name) &&
      (!/(arm64|x64|ia32|amd64)/i.test(a.name) ||
        a.name.toLowerCase().includes(arch) ||
        (arch === "x64" && /amd64/i.test(a.name))) &&
      (!a.name.endsWith(".zip") || /macos|darwin/i.test(a.name)),
  );
  for (const pattern of formats[platform] || []) {
    const a = eligible.find((a) => pattern.test(a.name));
    if (a) return a;
  }
}
function expectedHash(text, name, single) {
  for (const line of text.split(/\r?\n/)) {
    const m = /^([a-f0-9]{64})(?:\s+\*?(.+))?$/i.exec(line.trim());
    if (m && (m[2] === name || (single && !m[2]))) return m[1].toLowerCase();
  }
  throw Error("Checksum missing for " + name);
}
async function request(asset) {
  const headers = {
    Accept: asset ? "application/octet-stream" : "application/vnd.github+json",
    "User-Agent": "Stageworks-Updater",
  };
  if (process.env.STAGEWORKS_GITHUB_TOKEN)
    headers.Authorization = "Bearer " + process.env.STAGEWORKS_GITHUB_TOKEN;
  if (asset && !Number.isSafeInteger(asset.id)) throw Error("Invalid asset ID");
  const r = await fetch(
    repository + (asset ? "/assets/" + asset.id : "/latest"),
    { headers, signal: AbortSignal.timeout(asset ? 1800000 : 20000) },
  );
  if (!r.ok)
    throw Error(
      r.status === 404
        ? "No published stable release found or repository unavailable."
        : "GitHub returned " + r.status,
    );
  return r;
}
async function download(release, asset, dir, progress) {
  const checksum =
    release.assets.find((a) => a.name === asset.name + ".sha256") ||
    release.assets.find((a) => a.name === "SHA256SUMS.txt");
  let expected = asset.digest?.match(/^sha256:([a-f0-9]{64})$/i)?.[1];
  if (checksum) {
    if (checksum.size > 1048576) throw Error("Unexpected checksum file size.");
    const hash = expectedHash(
      await (await request(checksum)).text(),
      asset.name,
      checksum.name.endsWith(".sha256"),
    );
    if (expected && hash !== expected) throw Error("Release hashes disagree.");
    expected = hash;
  }
  if (!expected)
    throw Error("No SHA-256 published. Automatic installation disabled.");
  const r = await request(asset),
    hash = createHash("sha256"),
    file = path.join(dir, asset.name);
  let bytes = 0,
    last = 0;
  await pipeline(
    r.body,
    async function* (stream) {
      for await (const chunk of stream) {
        bytes += chunk.length;
        if (bytes > asset.size) throw Error("Download larger than expected.");
        hash.update(chunk);
        if (Date.now() - last >= 120 || bytes === asset.size) {
          progress(bytes, asset.size);
          last = Date.now();
        }
        yield chunk;
      }
    },
    createWriteStream(file, { flags: "wx" }),
  );
  if (bytes !== asset.size || hash.digest("hex") !== expected)
    throw Error("SHA-256 verification failed. Installer discarded.");
  return file;
}
function updater(trusted, desk, canQuit) {
  const { app, shell, dialog, BrowserWindow } = require("electron");
  let release,
    asset,
    running = false;
  trusted("update", async (action) => {
    if (running) throw Error("Update in progress.");
    if (action === "check") {
      release = undefined;
      asset = undefined;
      const data = await (await request()).json();
      if (compare(data.tag_name, app.getVersion()) <= 0)
        return { current: true };
      release = data;
      asset = matchAsset(data.assets);
      return {
        title: data.name || data.tag_name,
        notes: data.body || "",
        asset: asset?.name,
      };
    }
    if (action !== "install" || !asset || !release || !app.isPackaged)
      throw Error("Use a packaged build to install updates.");
    if (!canQuit())
      throw Error(
        "Save your show, finish recording and close Converter before updating.",
      );
    if (
      (
        await dialog.showMessageBox(desk, {
          message: "Download, verify and install " + asset.name + "?",
          buttons: ["Cancel", "Install"],
          defaultId: 0,
          cancelId: 0,
        })
      ).response !== 1
    )
      return;
    running = true;
    let dir;
    try {
      dir = await fs.mkdtemp(
        path.join(app.getPath("temp"), "stageworks-update-"),
      );
      const file = await download(release, asset, dir, (bytes, total) => {
        if (!desk.isDestroyed())
          desk.webContents.send("update-progress", bytes, total);
      });
      if (
        !canQuit() ||
        desk.isDestroyed() ||
        BrowserWindow.getAllWindows().length > 1
      )
        throw Error(
          "Close extra windows and save all changes before installing.",
        );
      if (process.platform === "win32" && /\.exe$/i.test(file)) {
        const installer = spawn(
          file,
          [
            "/VERYSILENT",
            "/NORESTART",
            "/SUPPRESSMSGBOXES",
            "/RELAUNCH=1",
            "/DIR=" + path.dirname(process.execPath),
          ],
          { detached: true, stdio: "ignore", windowsHide: true },
        );
        await once(installer, "spawn");
        installer.unref();
        app.quit();
        return;
      }
      if (
        (process.platform === "darwin" && file.endsWith(".zip")) ||
        (process.platform === "linux" && file.endsWith(".tar.gz"))
      ) {
        const mac = process.platform === "darwin";
        const target = mac
          ? path.resolve(process.execPath, "../../..")
          : path.dirname(process.execPath);
        if (
          mac
            ? path.basename(target) !== "Stageworks.app"
            : path.basename(target) !== "Stageworks-linux-x64"
        ) {
          shell.showItemInFolder(file);
          return "Verified. Extract manually outside the running folder.";
        }
        const staging = await fs.mkdtemp(
          path.join(path.dirname(target), ".stageworks-"),
        );
        const unpack = mac
          ? spawn("/usr/bin/ditto", ["-x", "-k", file, staging])
          : spawn("tar", ["-xzf", file, "-C", staging, "--no-same-owner"], {
              stdio: "ignore",
            });
        if ((await once(unpack, "close"))[0] !== 0)
          throw Error("Extraction failed.");
        const next = mac ? path.join(staging, "Stageworks.app") : staging;
        await fs.access(
          path.join(next, path.relative(target, process.execPath)),
          fs.constants.X_OK,
        );
        const backup = target + ".previous-" + Date.now();
        const helper = spawn(
          "/bin/sh",
          [
            "-c",
            'while kill -0 "$1" 2>/dev/null; do sleep 1; done; mv "$2" "$3" || exit 1; mv "$4" "$2" || mv "$3" "$2"; exec "$5"',
            "update",
            String(process.pid),
            target,
            backup,
            next,
            process.execPath,
          ],
          { detached: true, stdio: "ignore", cwd: dir },
        );
        await once(helper, "spawn");
        helper.unref();
        app.quit();
        return;
      }
      shell.showItemInFolder(file);
      return "SHA-256 verified. Open the package to finish installation.";
    } catch (e) {
      if (dir) await fs.rm(dir, { recursive: true, force: true });
      throw e;
    } finally {
      running = false;
    }
  });
}
module.exports = { updater, compare, matchAsset, expectedHash };
