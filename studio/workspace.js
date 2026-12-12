"use strict";
(() => {
  const root = () => $("studio-root").shadowRoot;
  const dlg = el("dialog", "prefs");
  document.body.append(dlg);
  function page(title) {
    const close = button("Done", () => dlg.close());
    dlg.replaceChildren(el("h2", "", title), close);
    if (!dlg.open) dlg.showModal();
  }
  function add(label, field) {
    const row = el("label", "field", label);
    row.append(field);
    dlg.append(row);
    return field;
  }
  function select(items, value) {
    const x = el("select");
    for (const [v, l] of items) x.add(option(v, l));
    x.value = value;
    return x;
  }
  function cmd(id, fn) {
    const b = button(id, fn);
    b.hidden = true;
    b.id = id;
    document.body.append(b);
  }
  async function remotePage(action = "status", config) {
    page("Network remote");
    const msg = el("p", "", "Checking service…");
    dlg.append(msg);
    try {
      network = await stage.remote(action, config);
      sendState();
    } catch (e) {
      msg.textContent = e.message;
      dlg.append(button("Back", () => remotePage()));
      return;
    }
    if (!msg.isConnected) return;
    if (network.url) {
      msg.textContent =
        "Online · Scan on the same network. Verify this self-signed certificate before entering your password.";
      const addr = add("Address", el("input"));
      addr.readOnly = true;
      addr.value = network.url;
      addr.onclick = () => addr.select();
      const img = el("img");
      img.src = network.qr;
      img.alt = "Open Stageworks Remote";
      img.width = 188;
      dlg.append(
        img,
        el("p", "fingerprint", "SHA-256  " + network.fingerprint),
        button("Stop remote", () => remotePage("stop")),
      );
    } else {
      msg.textContent =
        "Offline · Use a private network. Choose the computer’s LAN address for phone access. 127.0.0.1 works on this computer only.";
      const ips = await stage.interfaces();
      if (!msg.isConnected) return;
      const ip = add(
        "Listen address",
        select(
          ips.map((a) => [a, a]),
          ips.includes(network.host) ? network.host : ips[0],
        ),
      );
      const port = add("Port", el("input"));
      port.type = "number";
      port.value = network.port || 8765;
      const pass = add("Password", el("input"));
      pass.type = "password";
      pass.autocomplete = "new-password";
      pass.maxLength = 128;
      pass.placeholder = network.configured
        ? "Blank keeps existing password"
        : "10–128 characters";
      dlg.append(
        el(
          "p",
          "",
          "Signed-in browsers stay connected for up to 30 days. A new password signs out every device.",
        ),
        button(
          "Start remote",
          () =>
            remotePage("start", {
              host: ip.value,
              port: port.valueAsNumber,
              password: pass.value,
            }),
          "accent",
        ),
      );
    }
    if (network.configured)
      dlg.append(button("Stop & revoke sessions", () => remotePage("revoke")));
  }
  cmd("remotePage", () => remotePage());
  const defaults = () => ({
    cols: [464, 480, 512, 464],
    order: [0, 1, 2, 3],
    off: [],
    split: 428 / 932,
    monitor: "Both",
    fps: 24,
    quality: 320,
    fit: "Fit",
  });
  let layout =
    JSON.parse(localStorage.getItem("layout") || "null") || defaults();
  const presets = new Map(JSON.parse(localStorage.getItem("layouts") || "[]"));
  const names = [
    "Monitors",
    "Composition / Layer",
    "Clip / Effects",
    "Media browser",
  ];
  function persist() {
    localStorage.setItem("layout", JSON.stringify(layout));
    localStorage.setItem("layouts", JSON.stringify([...presets]));
  }
  function apply() {
    const r = root(),
      d = r?.querySelector(".desk");
    if (!d) return requestAnimationFrame(apply);
    d.style.gridTemplateRows =
      "24px 44px minmax(150px," +
      layout.split +
      "fr) 56px minmax(150px," +
      (1 - layout.split) +
      "fr) 24px";
    const dock = r.querySelector(".dock"),
      ids = layout.order.filter((i) => !layout.off.includes(i));
    dock.style.gridTemplateColumns = ids
      .map((i) => "minmax(0," + layout.cols[i] + "fr)")
      .join(" ");
    d.dataset.monitor = layout.monitor;
    d.dataset.fit = layout.fit;
    mixer.monitor = layout;
    const sections = [...dock.children];
    sections.forEach((s, i) => {
      s.style.order = layout.order.indexOf(i);
      s.style.display = ids.includes(i) ? "" : "none";
    });
    function grip(node, vertical, index) {
      if (node.querySelector(":scope > .grip")) return;
      const g = el("div", "grip " + (vertical ? "vert" : "horiz"));
      g.title = "Drag to resize · Double-click to reset sizes";
      node.append(g);
      g.ondblclick = () => {
        const a = defaults();
        layout.cols = a.cols;
        layout.split = a.split;
        apply();
        persist();
      };
      g.onpointerdown = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        g.setPointerCapture(e.pointerId);
        const list = layout.order.filter((i) => !layout.off.includes(i)),
          b = list[list.indexOf(index) + 1];
        const start = sections[index]?.offsetWidth,
          total = start + sections[b]?.offsetWidth;
        const sum = layout.cols[index] + layout.cols[b],
          initial = layout.split;
        g.onpointermove = (m) => {
          if (vertical) {
            if (b === undefined) return;
            const min = Math.min(185, total * 0.4);
            layout.cols[index] =
              (sum *
                Math.max(
                  min,
                  Math.min(total - min, start + m.clientX - e.clientX),
                )) /
              total;
            layout.cols[b] = sum - layout.cols[index];
          } else
            layout.split = Math.max(
              0.26,
              Math.min(
                0.72,
                initial + (m.clientY - e.clientY) / (innerHeight - 148),
              ),
            );
          apply();
        };
        g.onlostpointercapture = () => {
          g.onpointermove = null;
          persist();
        };
      };
    }
    grip(r.querySelector(".transport"), false);
    sections.forEach((s, i) => {
      grip(s, true, i);
      s.lastElementChild.hidden = ids.at(-1) === i;
    });
  }
  requestAnimationFrame(apply);
  function workspace() {
    page("Workspace & preview");
    dlg.append(
      el(
        "p",
        "",
        "Drag the seams between panels or above transport. Double-click a monitor to enlarge it.",
      ),
    );
    for (const [key, label, choices] of [
      ["monitor", "Monitor view", ["Both", "Program", "Preview"]],
      ["fps", "Monitor FPS", [12, 24, 30, 60]],
      ["quality", "Monitor width (px)", [160, 320, 640, 960]],
      ["fit", "Media preview", ["Fit", "Fill", "Stretch"]],
    ]) {
      const x = add(
        label,
        select(
          choices.map((v) => [v, v]),
          layout[key],
        ),
      );
      x.onchange = () => {
        layout[key] = typeof choices[0] === "number" ? +x.value : x.value;
        apply();
        persist();
      };
    }
    for (const [pos, i] of layout.order.entries()) {
      const x = add(names[i], el("input"));
      x.type = "checkbox";
      x.checked = !layout.off.includes(i);
      x.disabled = x.checked && layout.off.length === 3;
      x.onchange = () => {
        layout.off = x.checked
          ? layout.off.filter((v) => v !== i)
          : [...layout.off, i];
        refresh();
      };
      if (pos)
        x.parentNode.append(
          button("Move left", () => {
            layout.order.splice(pos, 1);
            layout.order.splice(pos - 1, 0, i);
            refresh();
          }),
        );
    }
    const name = add("Layout name", el("input"));
    name.maxLength = 40;
    function refresh() {
      apply();
      persist();
      workspace();
    }
    dlg.append(
      button(
        "Save layout",
        () => {
          if (name.value.trim()) {
            presets.set(name.value.trim(), structuredClone(layout));
            refresh();
          } else name.focus();
        },
        "accent",
      ),
      button("Reset to default", () => {
        layout = defaults();
        refresh();
      }),
    );
    if (presets.size) {
      const list = add(
        "Saved layouts",
        select(
          [...presets.keys()].map((k) => [k, k]),
          presets.keys().next().value,
        ),
      );
      dlg.append(
        button("Load layout", () => {
          layout = structuredClone(presets.get(list.value));
          refresh();
        }),
        button("Delete layout", () => {
          presets.delete(list.value);
          refresh();
        }),
      );
    }
  }
  cmd("workspace", workspace);
  cmd("graphics", async () => {
    page("Graphics & decoding");
    const devices = el("p", "", "Checking local adapters…");
    dlg.append(devices);
    stage
      .adapters()
      .then(
        (a) => (devices.textContent = a.join(" / ") || "No adapter reported"),
      )
      .catch(() => (devices.textContent = "Adapter details unavailable"));
    const pref = add(
      "Renderer",
      select(
        [
          ["off", "Canvas 2D"],
          ["auto", "WebGPU · System default"],
          ["high-performance", "WebGPU · High performance"],
          ["low-power", "WebGPU · Power saving"],
        ],
        localStorage.getItem("gpu") || "off",
      ),
    );
    const codec = add("Additional WebCodecs decoder", el("input"));
    codec.type = "checkbox";
    codec.checked = localStorage.getItem("codec") === "on";
    const status = el(
      "p",
      "",
      mixer.gpu?.failure || mixer.gpuError || mixer.backend,
    );
    dlg.append(
      el(
        "p",
        "",
        "Allow this app to use the local GPU for compositing? The OS chooses a device matching your preference. Optional extra decoding uses more resources and applies on the next clip launch.",
      ),
      status,
    );
    const b = button(
      "Allow & apply",
      async () => {
        b.disabled = true;
        status.textContent = "Applying…";
        try {
          await mixer.configureGPU(pref.value, codec.checked);
          status.textContent = mixer.gpuError || "WebGPU ready";
        } finally {
          b.disabled = false;
        }
      },
      "accent",
    );
    dlg.append(b);
  });
  cmd("manual", () => {
    page("Stageworks user manual");
    const frame = el("iframe");
    frame.src = "manual.html";
    frame.title = "User manual";
    dlg.append(frame);
  });
})();

(() => {
  let copied, fx;
  const undo = [],
    redo = [];
  let last,
    previous = 0,
    restoring = false,
    project;
  function track() {
    if (restoring || !show) return;
    const data = JSON.stringify(show);
    if (!dirty && project === show && undo.length === 0) {
      last = data;
      return;
    }
    if (project !== show) {
      project = show;
      last = data;
      undo.length = redo.length = 0;
      return;
    }
    if (data === last) return;
    const now = performance.now();
    if (!undo.length || now - previous > 260) {
      undo.push(last);
      if (undo.length > 60) undo.shift();
    }
    previous = now;
    last = data;
    redo.length = 0;
  }
  track();
  let queued = false;
  window.addEventListener("studio-update", () => {
    if (queued || restoring) return;
    queued = true;
    queueMicrotask(() => {
      if (!queued) return;
      queued = false;
      track();
    });
  });
  function restore(from, to) {
    if (queued) {
      queued = false;
      track();
    }
    if (!from.length || rec || savingCapture) return;
    const row = li,
      col = si,
      wasBlack = black;
    restoring = true;
    try {
      to.push(last);
      install(JSON.parse(from.pop()), title);
      project = show;
      black = wasBlack;
      li = Math.min(row, show.layers.length - 1);
      si = col;
      last = JSON.stringify(show);
      previous = 0;
      mark();
      inspector();
    } finally {
      restoring = false;
    }
  }
  const get = () => layer().clips[slot()];
  const actions = {
    undo: () => restore(undo, redo),
    redo: () => restore(redo, undo),
    copySlot: () => {
      copied = captureNode("Clip", false) || copied;
    },
    cutSlot: () => {
      copied = captureNode("Clip", true) || copied;
    },
    pasteSlot: () => {
      if (copied) pasteNode(copied);
    },
    selectAll: () => studio.edit("selection", "filled"),
    selectEmpty: () => studio.edit("selection", "all"),
    duplicateLayer: () => {
      if (show.layers.length < 8) {
        const l = structuredClone(layer());
        l.name = l.name.slice(0, 22) + " copy";
        l.active = -1;
        l.controls = {};
        show.layers.splice(++li, 0, l);
        mark();
        inspector();
      }
    },
    duplicateDeck: () => {
      if (show.banks.length < 16) {
        const i = slot(0);
        for (const l of show.layers)
          l.clips.push(...structuredClone(l.clips.slice(i, i + COLUMNS)));
        show.columnRules.push(
          ...structuredClone(show.columnRules.slice(i, i + COLUMNS)),
        );
        show.banks.push(show.banks[show.bank] + " copy");
        show.bank = show.banks.length - 1;
        mark();
        showUI();
      }
    },
    duplicateColumn: () => {
      const col = Array.from(
        { length: COLUMNS },
        (_, n) => (si + n + 1) % COLUMNS,
      ).find((i) => show.layers.every((l) => !l.clips[slot(i)]));
      if (col === undefined) return say("No empty column in this deck", true);
      for (const l of show.layers)
        l.clips[slot(col)] = structuredClone(l.clips[slot()]);
      show.columnRules[slot(col)] = structuredClone(show.columnRules[slot()]);
      si = col;
      mark();
      inspector();
    },
    clearColumn: () => {
      if (!confirm("Clear column " + (si + 1) + " on this deck?")) return;
      for (const l of show.layers) {
        cancel(l);
        if (l.active === slot()) stop(l);
        l.clips[slot()] = null;
      }
      mark();
      inspector();
    },
  };
  for (const scope of ["Layer", "Column", "Deck", "Group"]) {
    for (const op of ["copy", "cut", "paste"]) {
      actions[op + scope + "Node"] = () => {
        if (op === "paste") {
          if (copied?.scope === scope) pasteNode(copied);
        } else copied = captureNode(scope, op === "cut") || copied;
      };
    }
  }
  for (const scope of ["Composition", "Group", "Layer", "Clip"]) {
    actions["stack" + scope] = () => editChain(scope);
    actions["copy" + scope] = () => {
      const node = scopeNode(scope);
      if (node)
        fx = {
          ...readLook(fxState(scope)),
          filters: structuredClone(node.filters),
          chain: structuredClone(node.chain || []),
        };
    };
    actions["paste" + scope] = () => {
      const node = scopeNode(scope);
      if (node && fx) {
        Object.assign(fxState(scope), readLook(fx));
        node.chain = structuredClone(fx.chain);
        if (scope === "Clip") node.filters = structuredClone(fx.filters);
        mark();
      }
    };
  }
  window.studio.can = (id) => {
    if (["undo", "redo"].includes(id))
      return !!(id === "undo" ? undo : redo).length && !rec && !savingCapture;
    if (id === "duplicateLayer" || id === "add") return show.layers.length < 8;
    if (id === "duplicateDeck" || id === "addBank")
      return show.banks.length < 16;
    if (id === "remove") return show.layers.length > 1;
    if (id === "labelGroup") return !!layer().group;
    if (id === "labelClip") return !!get();
    if (id === "previewClip") return !!get() && get().kind !== "camera";
    if (studio.selection && ["copySlot", "cutSlot"].includes(id)) return true;
    if (["copySlot", "cutSlot", "clearClip", "triggerClip"].includes(id))
      return !!get();
    if (id.endsWith("Node"))
      return id.startsWith("paste")
        ? copied?.scope === id.slice(5, -4)
        : !id.includes("Group") || !!layer().group;
    if (id.startsWith("stack")) return !!scopeNode(id.slice(5));
    if (id === "pasteSlot") return !!copied;
    if (id.startsWith("copy")) return !!scopeNode(id.slice(4));
    if (id.startsWith("paste"))
      return !!fx && (id === "pasteClip" ? !!get() : !!scopeNode(id.slice(5)));
    return !$(id)?.disabled;
  };
  for (const scope of ["Layer", "Column", "Clip", "Group"])
    actions["label" + scope] = () => {
      const o = {
        Layer: layer(),
        Column: show.columnRules[slot()],
        Clip: get(),
        Group: show.groups[layer().group - 1],
      }[scope];
      if (!o) return;
      const box = el("dialog", "prefs"),
        value = el("input"),
        pick = el("select");
      const field = scope === "Layer" ? "name" : "label";
      value.maxLength = 24;
      value.value = o[field] || "";
      value.placeholder = scope + " name";
      for (const [c, n] of [
        ["", "Default"],
        ["#3b82f6", "Blue"],
        ["#a855f7", "Purple"],
        ["#f59e0b", "Orange"],
        ["#22c55e", "Green"],
        ["#14b8a6", "Teal"],
        ["#ec4899", "Pink"],
      ])
        pick.add(option(c, n));
      pick.value = o.color || "";
      function apply() {
        o[field] =
          value.value.trim() || (scope === "Layer" ? "Layer " + (li + 1) : "");
        o.color = pick.value;
        mark();
        box.close();
      }
      box.append(
        el("h2", "", scope + " label & color"),
        button("Cancel", () => box.close()),
        el("p", "", "Display name"),
        value,
        pick,
        button("Apply", apply, "accent"),
      );
      value.onkeydown = (e) => {
        if (e.key === "Enter") apply();
      };
      document.body.append(box);
      box.onclose = () => box.remove();
      box.showModal();
      value.select();
    };
  actions.triggerClip = () => cue([[layer(), slot()]]);
  actions.triggerRules = () => {
    const box = el("dialog", "prefs");
    box.style.width = "min(800px,96vw)";
    document.body.append(box);
    box.onclose = () => box.remove();
    box.append(
      el("h2", "", "Launch rules"),
      button("Done", () => box.close()),
    );
    const entries = [
      [
        show.groups[layer().group - 1]?.label || "Group " + layer().group,
        show.groups[layer().group - 1],
      ],
      ["Layer " + (li + 1), layer()],
      ["Column " + (si + 1), show.columnRules[slot()]],
      ["Clip", get()],
    ];
    box.append(
      el(
        "p",
        "",
        "The lowest explicit choice wins. Inherit follows the level above, starting with transport quantization and column launches enabled.",
      ),
    );
    for (const [label, obj] of entries) {
      if (!obj) continue;
      const row = el("div", "field", label),
        snap = el("select"),
        ignore = el("select");
      snap.add(option("", "Inherit timing"));
      for (const n of [0, 0.25, 0.5, 1, 2, 4, 8, 16])
        snap.add(option(n, n ? n + " beats" : "Immediate"));
      ignore.add(option("", "Inherit launch"));
      ignore.add(option("true", "Ignore column"));
      ignore.add(option("false", "Join column"));
      snap.value = obj.snap ?? "";
      ignore.value = obj.ignore ?? "";
      snap.onchange = () => {
        obj.snap = snap.value === "" ? null : +snap.value;
        mark();
      };
      ignore.onchange = () => {
        obj.ignore = ignore.value === "" ? null : ignore.value === "true";
        mark();
      };
      row.append(snap, ignore);
      box.append(row);
      if (obj !== show.columnRules[slot()]) {
        const f = el("select");
        for (const [v, n] of [
          ["", "Inherit fader"],
          ["true", "Restart on rise"],
          ["false", "Normal fader"],
        ])
          f.add(option(v, n));
        f.value = obj.fader ?? "";
        f.onchange = () => {
          obj.fader = f.value === "" ? null : f.value === "true";
          mark();
        };
        row.append(f);
      }
    }
    box.showModal();
  };
  const original = studio.command;
  studio.command = (id) => {
    if (!studio.can(id)) return;
    if (Object.hasOwn(actions, id)) {
      actions[id]();
      refreshDesk();
    } else original(id);
  };
  document.addEventListener("keydown", (e) => {
    if (
      !(e.ctrlKey || e.metaKey) ||
      (e.altKey && !["a", "p"].includes(e.key.toLowerCase())) ||
      e.repeat ||
      document.querySelector("dialog[open]") ||
      e
        .composedPath()
        .some((n) => n.matches?.("textarea,input,select,[contenteditable]"))
    )
      return;
    const key = e.key.toLowerCase();
    if (!e.shiftKey && (key === "a" || (e.altKey && key === "p"))) {
      e.preventDefault();
      studio.command(
        key === "p" ? "shot" : e.altKey ? "selectEmpty" : "selectAll",
      );
      return;
    }
    if (
      !e.shiftKey &&
      "xcv".includes(key) &&
      studio.clipboardScope !== "Clip"
    ) {
      e.preventDefault();
      studio.command(
        { x: "cut", c: "copy", v: "paste" }[key] +
          studio.clipboardScope +
          "Node",
      );
      return;
    }
    const action = (
      e.shiftKey
        ? { s: "collect", z: "redo", a: "editScreens", c: "settings" }
        : {
            ",": "workspace",
            s: "save",
            n: "newShow",
            o: "open",
            l: "add",
            k: "addBank",
            z: "undo",
            y: "redo",
            c: "copySlot",
            v: "pasteSlot",
            x: "cutSlot",
          }
    )[e.key.toLowerCase()];
    if (action) {
      e.preventDefault();
      studio.command(action);
    }
  });
})();
