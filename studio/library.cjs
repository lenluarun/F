"use strict";
const path = require("node:path");
const fs = require("node:fs/promises");
const { app, dialog, shell, nativeImage } = require("electron");
const { probe } = require("./conversion.cjs");
module.exports = function library(
  trusted,
  desk,
  register,
  sources,
  types,
  open,
) {
  const folders = new Set();
  const names = new Intl.Collator(undefined, { numeric: true });
  // Retain only incomplete listings. A fresh open always rescans the folder.
  const pages = new Map();
  function allow(dir) {
    if (
      typeof dir !== "string" ||
      !path.isAbsolute(dir) ||
      /^[\\/]{2}/.test(dir) ||
      dir.includes("\0")
    )
      throw Error("Choose a local folder.");
    const clean = path.normalize(dir);
    folders.add(clean);
    return clean;
  }
  const preferences = path.join(app.getPath("userData"), "folders.json");
  let state;
  async function dirs() {
    if (!state) {
      let saved;
      try {
        saved = JSON.parse(await fs.readFile(preferences, "utf8"));
      } catch {}
      const roots = [
        app.getPath("home"),
        app.getPath("videos"),
        app.getPath("downloads"),
      ];
      if (process.platform === "win32")
        await Promise.all(
          Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", async (c) => {
            const root = c + ":\\";
            try {
              await fs.access(root);
              roots.push(root);
            } catch {}
          }),
        );
      else roots.push("/");
      state = {
        roots: roots.map(allow),
        favorites: (saved?.favorites || []).map(allow),
        recent: (saved?.recent || []).map(allow),
      };
    }
    return state;
  }
  trusted("browse", async (action, dir, offset = 0) => {
    const data = await dirs();
    if (action === "roots") return data;
    if (action === "locate") return allow(path.dirname(sources.get(dir).file));
    if (action === "pick") {
      const r = await dialog.showOpenDialog(desk, {
        properties: ["openDirectory"],
      });
      return r.canceled ? null : allow(r.filePaths[0]);
    }
    if (!folders.has(dir)) throw Error("Open the folder first.");
    if (action === "favorite") {
      data.favorites = data.favorites.includes(dir)
        ? data.favorites.filter((d) => d !== dir)
        : [dir, ...data.favorites];
    } else if (action === "open" && !offset)
      data.recent = [dir, ...data.recent.filter((d) => d !== dir)].slice(0, 10);
    if (action !== "expand" && !offset)
      await fs.writeFile(preferences, JSON.stringify(data));
    if (action === "favorite") return data;
    const entries =
      (offset && pages.get(dir)) ||
      (await fs.readdir(dir, { withFileTypes: true }))
        .filter(
          (e) =>
            e.isDirectory() ||
            (e.isFile() &&
              Object.hasOwn(
                types,
                path.extname(e.name).slice(1).toLowerCase(),
              )),
        )
        .sort(
          (a, b) =>
            Number(b.isDirectory()) - Number(a.isDirectory()) ||
            names.compare(a.name, b.name),
        );
    pages.delete(dir);
    if (offset + 100 < entries.length) {
      if (pages.size >= 4) pages.delete(pages.keys().next().value);
      pages.set(dir, entries);
    }
    const rows = await Promise.all(
      entries.slice(offset, offset + 100).map(async (e) => {
        const file = path.join(dir, e.name);
        if (e.isDirectory()) return { dir: allow(file), name: e.name };
        const stat = await fs.stat(file).catch(() => null);
        return {
          ...register(file),
          bytes: stat?.size,
          modified: stat?.mtimeMs,
        };
      }),
    );
    return {
      dir,
      parent: allow(path.dirname(dir)),
      rows,
      total: entries.length,
      ...data,
    };
  });
  trusted("mediaAction", async (action, id) => {
    const file = sources.get(id)?.file;
    if (action === "convert") return open(file);
    if (action === "thumbnail") {
      const r = await dialog.showOpenDialog(desk, {
        properties: ["openFile"],
        filters: [{ name: "Thumbnail", extensions: ["png", "jpeg", "jpg"] }],
      });
      if (!r.canceled)
        return nativeImage
          .createFromPath(r.filePaths[0])
          .resize({ width: 160 })
          .toDataURL();
    }
    if (!file) return;
    if (action === "reveal") shell.showItemInFolder(file);
    if (action === "probe") return probe(file);
  });
  trusted("plugins", async (dir) => {
    if (!dir) {
      const r = await dialog.showOpenDialog(desk, {
        properties: ["openDirectory"],
      });
      if (r.canceled) return;
      dir = allow(r.filePaths[0]);
    }
    if (!folders.has(dir)) throw Error("Select a plug-in folder.");
    const plugins = [];
    async function scan(root, depth) {
      for (const e of await fs.readdir(root, { withFileTypes: true })) {
        if (e.isSymbolicLink()) continue;
        if (/\.(vst3?|dll|so)$/i.test(e.name)) plugins.push(e.name);
        else if (e.isDirectory() && depth)
          await scan(path.join(root, e.name), depth - 1).catch(() => {});
      }
    }
    await scan(dir, 5);
    return { dir, plugins };
  });
};
