"use strict";
// Each additional projector samples the clean program stream independently.
const screens = new Map();
function sliceDefaults(data = {}) {
  const n = (key, def, lo = 0, hi = 100) => bounded(data?.[key], lo, hi, def);
  const width = n("width", 100, 1),
    height = n("height", 100, 1);
  return {
    width,
    height,
    x: n("x", 0, 0, 100 - width),
    y: n("y", 0, 0, 100 - height),
    left: n("left", 0),
    top: n("top", 0),
    sizeX: n("sizeX", 100, 1, 200),
    sizeY: n("sizeY", 100, 1, 200),
    rotation: n("rotation", 0, -180, 180),
    flipX: !!data?.flipX,
    flipY: !!data?.flipY,
    shape: ["Triangle", "Circle", "Diamond", "Heart"].includes(data?.shape)
      ? data.shape
      : "Rectangle",
    fadeL: n("fadeL", 0, 0, 50),
    fadeR: n("fadeR", 0, 0, 50),
  };
}
function mappedScreens(data) {
  const entries = Object.entries(data || {})
    .filter(([id, v]) => /^-?\d+$/.test(id) && Array.isArray(v))
    .slice(0, 16);
  return Object.fromEntries(
    entries.map(([id, v]) => [id, v.slice(0, 16).map(sliceDefaults)]),
  );
}
function renderSlices(win, id, media) {
  if (!win || win.closed || !media) return;
  const doc = win.document,
    base = doc.querySelector("video");
  if (!base) return;
  let plane = doc.getElementById("slices");
  if (!plane) {
    plane = doc.createElement("div");
    plane.id = "slices";
    plane.style.cssText = "position:absolute;inset:0;transform-origin:0 0";
    doc.body.append(plane);
  }
  plane.style.transform = base.style.transform;
  const slices = show.screens[id] || [];
  base.style.visibility = slices.length ? "hidden" : "visible";
  while (plane.children.length > slices.length) plane.lastChild.remove();
  slices.forEach((s, i) => {
    let box = plane.children[i];
    if (!box) {
      box = doc.createElement("div");
      const video = doc.createElement("video");
      video.muted = true;
      video.autoplay = true;
      video.srcObject = media;
      box.append(video);
      plane.append(box);
    }
    const paths = {
      Triangle: "polygon(50% 0,100% 100%,0 100%)",
      Circle: "ellipse(50% 50%)",
      Diamond: "polygon(50% 0,100% 50%,50% 100%,0 50%)",
      Heart:
        "polygon(50% 100%,7% 50%,0 26%,8% 8%,25% 0,50% 17%,75% 0,92% 8%,100% 26%,93% 50%)",
    };
    Object.assign(box.style, {
      position: "absolute",
      overflow: "hidden",
      left: s.left + "%",
      top: s.top + "%",
      width: s.sizeX + "%",
      height: s.sizeY + "%",
      clipPath: paths[s.shape] || "none",
      transform:
        "rotate(" +
        s.rotation +
        "deg) scale(" +
        (s.flipX ? -1 : 1) +
        "," +
        (s.flipY ? -1 : 1) +
        ")",
      maskImage:
        "linear-gradient(to right,transparent,black " +
        s.fadeL +
        "%,black " +
        (100 - s.fadeR) +
        "%,transparent)",
    });
    Object.assign(box.firstChild.style, {
      position: "absolute",
      width: 10000 / s.width + "%",
      height: 10000 / s.height + "%",
      left: (-100 * s.x) / s.width + "%",
      top: (-100 * s.y) / s.height + "%",
    });
  });
}
function refreshScreens() {
  if (out && !out.closed && stream) renderSlices(out, primaryDisplay, stream);
  for (const [id, s] of screens) renderSlices(s.win, id, s.media);
}
let primaryDisplay;
function closeScreens() {
  for (const { win } of screens.values()) if (!win.closed) win.close();
  if (out && !out.closed) out.close();
}
async function toggleScreen(id) {
  if (screens.has(id)) {
    screens.get(id).win.close();
    return;
  }
  const win = window.open("output.html", "projector-" + id);
  if (!win) throw Error("Display already in use or disconnected.");
  const media = $("program").captureStream(show.frameRate);
  screens.set(id, { win, media });
  try {
    for (let i = 0; i < 120 && !win.closed; i++) {
      const video = win.document.querySelector("video");
      if (video) {
        video.srcObject = media;
        await video.play();
        renderSlices(win, id, media);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    throw Error("Display did not initialize.");
  } catch (error) {
    if (!win.closed) win.close();
    throw error;
  }
}
stage.onProjectorClosed((id) => {
  const entry = screens.get(id);
  if (entry) entry.media.getTracks().forEach((t) => t.stop());
  screens.delete(id);
  window.dispatchEvent(new Event("studio-update"));
});
async function editScreens() {
  const { list, selected } = await stage.displays();
  const dialog = el("dialog");
  dialog.id = "mappingEditor";
  document.body.append(dialog);
  let id = selected,
    index = 0;
  const render = () => {
    dialog.replaceChildren();
    const select = el("select");
    for (const d of list)
      select.add(option(d.id, d.label + " · " + d.width + " × " + d.height));
    select.value = id;
    select.onchange = () => {
      id = Number(select.value);
      index = 0;
      render();
    };
    const bar = el("div", "bar");
    const active = () =>
      screens.has(id) || (id === primaryDisplay && out && !out.closed);
    const toggle = button(
      active() ? "Close output" : "Open output",
      async () => {
        try {
          if (id === selected) $("output").click();
          else await toggleScreen(id);
          setTimeout(render, 300);
        } catch (e) {
          say(e.message, true);
        }
      },
    );
    bar.append(
      select,
      toggle,
      el("span", "push"),
      button("Done", () => dialog.close(), "accent"),
    );
    dialog.append(bar);
    const slices = (show.screens[id] ??= []);
    const actions = el("div", "bar");
    function commit() {
      mark();
      refreshScreens();
      render();
    }
    function add(s) {
      if (slices.length >= 16) return;
      slices.push(sliceDefaults(s));
      index = slices.length - 1;
      commit();
    }
    const chooser = el("select");
    slices.forEach((_, i) => chooser.add(option(i, "Slice " + (i + 1))));
    chooser.value = index;
    chooser.onchange = () => {
      index = Number(chooser.value);
      render();
    };
    actions.append(
      chooser,
      button("+ Slice", () => add()),
      button("Duplicate", () => add(slices[index])),
      button("Remove", () => {
        slices.splice(index, 1);
        index = Math.max(0, index - 1);
        commit();
      }),
    );
    dialog.append(actions);
    dialog.onkeydown = null;
    const s = slices[index];
    if (!s) {
      dialog.append(
        el(
          "p",
          "inner",
          "This display shows the full composition. Add a slice to crop or transform it.",
        ),
      );
      return;
    }
    const grid = el("div", "toolGrid");
    dialog.append(grid);
    for (const [name, fields] of [
      ["Input selection", ["x", "y", "width", "height"]],
      [
        "Output transformation",
        ["left", "top", "sizeX", "sizeY", "rotation", "fadeL", "fadeR"],
      ],
    ]) {
      const box = el("fieldset");
      box.append(el("legend", "", name + " · % or °"));
      grid.append(box);
      for (const k of fields) {
        const row = el("label", "", k);
        const input = el("input");
        input.type = "number";
        input.step = ".1";
        input.value = s[k];
        input.onchange = () => {
          s[k] = input.valueAsNumber;
          slices[index] = sliceDefaults(s);
          commit();
        };
        row.append(input);
        box.append(row);
      }
    }
    const tools = el("div", "inner");
    const shape = el("select");
    for (const v of ["Rectangle", "Triangle", "Circle", "Diamond", "Heart"])
      shape.add(option(v, v));
    shape.value = s.shape;
    shape.onchange = () => {
      s.shape = shape.value;
      commit();
    };
    tools.append(shape);
    const menu = el("div", "sliceButtons");
    const move = (delta) => {
      const to = index + delta;
      if (!slices[to]) return;
      slices.splice(index, 1);
      slices.splice(to, 0, s);
      index = to;
    };
    const half = (left) =>
      Object.assign(s, { left, top: 0, sizeX: 50, sizeY: 100 });
    const commands = {
      "Center X": () => (s.left = Math.max(0, (100 - s.sizeX) / 2)),
      "Center Y": () => (s.top = Math.max(0, (100 - s.sizeY) / 2)),
      "Mirror X": () => (s.flipX = !s.flipX),
      "Mirror Y": () => (s.flipY = !s.flipY),
      "Left half": () => half(0),
      "Right half": () => half(50),
      "Bring forward": () => move(1),
      "Send backward": () => move(-1),
      "Match input": () =>
        Object.assign(s, {
          left: s.x,
          top: s.y,
          sizeX: s.width,
          sizeY: s.height,
        }),
    };
    for (const [label, action] of Object.entries(commands))
      menu.append(
        button(label, () => {
          action();
          commit();
        }),
      );
    tools.append(menu);
    dialog.append(tools);
    dialog.onkeydown = (e) => {
      if (e.ctrlKey && e.code === "KeyD" && !e.shiftKey) {
        e.preventDefault();
        add(s);
      }
    };
  };
  dialog.onclose = () => dialog.remove();
  render();
  dialog.showModal();
}
window.addEventListener("DOMContentLoaded", () => {
  const screenButton = button("Screen slices", () =>
    editScreens().catch((e) => say(e.message, true)),
  );
  screenButton.id = "editScreens";
  screenButton.hidden = true;
  document.body.append(screenButton);
});
