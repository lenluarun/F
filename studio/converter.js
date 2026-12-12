"use strict";
const $ = (id) => document.getElementById(id),
  video = document.querySelector("video"),
  dialog = document.querySelector("dialog"),
  statusLine = (s) => ($("status").textContent = s);
const on = (id, fn) =>
  ($(id).onclick = () =>
    Promise.resolve()
      .then(fn)
      .catch((e) => statusLine(e.message)));
const numeric = ["width", "height", "fps", "start", "end", "still"];
function settings() {
  return {
    format: $("format").value,
    high: $("quality").value === "High",
    alpha: $("alpha").checked,
    mute: $("mute").checked,
    ...Object.fromEntries(numeric.map((id) => [id, $(id).valueAsNumber])),
  };
}
const defaults = settings();
const presets = [
  ["Stageworks playback", defaults],
  ["Lossless archive", { ...defaults, format: "lossless" }],
  ["DXV Normal RGB", { ...defaults, format: "dxv" }],
  ["ProRes 422 HQ", { ...defaults, format: "prores", high: true }],
  ["ProRes 4444 + alpha", { ...defaults, format: "prores", alpha: true }],
  ["Motion JPEG High", { ...defaults, format: "jpeg", high: true }],
];
const custom = JSON.parse(localStorage.getItem("presets") || "[]");
function list() {
  $("preset").replaceChildren(
    ...[...presets, ...custom].map(([name], i) => new Option(name, i)),
  );
}
function describe() {
  const f = $("format").value;
  $("note").textContent = {
    stage:
      "Lossless VP9 after 8-bit 4:2:0 conversion. Opus audio. Ready for the Files tab.",
    lossless:
      "Keep original dimensions and rate for lossless video. PCM float audio. For archiving.",
    copy: "No re-encoding. Preserves the first video and audio streams. No filters or trimming.",
    dxv: "Normal RGB only. Padded to 16-pixel boundaries. High and alpha DXV require an external encoder.",
    prores: "422 or 422 HQ. With alpha selects 4444.",
    jpeg: "Independent JPEG frames with PCM audio.",
    mp4: "H.264 with AAC for delivery. Use even dimensions.",
  }[f];
  $("quality").disabled = !["mp4", "jpeg", "prores"].includes(f);
  $("alpha").disabled = !["stage", "prores"].includes(f);
  if ($("alpha").disabled) $("alpha").checked = false;
  if ($("quality").disabled) $("quality").value = "Normal";
  for (const id of ["size", ...numeric]) $(id).disabled = f === "copy";
  if (f === "copy")
    for (const id of ["size", "start", "end", "fps", "width", "height"])
      $(id).value = 0;
}
list();
$("preset").onchange = () => {
  const o = [...presets, ...custom][+$("preset").value][1];
  for (const id of numeric) $(id).value = o[id];
  $("format").value = o.format;
  $("quality").value = o.high ? "High" : "Normal";
  $("mute").checked = o.mute;
  $("alpha").checked = o.alpha;
  $("size").value = o.width ? -1 : 0;
  describe();
};
$("format").onchange = describe;
describe();
$("size").onchange = () => {
  const w = +$("size").value;
  if (w >= 0) {
    $("width").value = w;
    $("height").value = (w * 9) / 16;
  }
};
$("width").oninput = $("height").oninput = () => ($("size").value = -1);
on("save", () => {
  const name = $("name").value.trim();
  if (!name) return statusLine("Enter a preset name.");
  custom.push([name, settings()]);
  localStorage.setItem("presets", JSON.stringify(custom));
  list();
  $("preset").value = presets.length + custom.length - 1;
  $("name").value = "";
});
let jobs = [],
  selected,
  busy = false,
  stop = false;
function updateRow(j) {
  j.row.classList.toggle("selected", selected === j);
  j.stateLabel.textContent = j.error || j.state;
  j.stateLabel.className = j.state;
  j.action.textContent = j.output ? "Reveal" : "×";
  j.action.disabled = j.state === "running";
}
function draw() {
  $("counter").textContent =
    jobs.length + (jobs.length === 1 ? " job" : " jobs");
  $("queue").replaceChildren(
    ...jobs.map((j) => {
      if (j.row) {
        updateRow(j);
        return j.row;
      }
      const row = document.createElement("div"),
        name = document.createElement("span"),
        state = document.createElement("small"),
        action = document.createElement("button");
      row.className = "job" + (selected === j ? " selected" : "");
      row.onclick = () => select(j);
      name.textContent = j.name;
      Object.assign(j, { row, stateLabel: state, action });
      updateRow(j);
      action.onclick = (e) => {
        e.stopPropagation();
        if (j.output) return tool.call("reveal", j.output);
        jobs = jobs.filter((x) => x !== j);
        if (selected === j) select(jobs[0]);
        draw();
      };
      row.append(name, state, action);
      return row;
    }),
  );
}
let previewId = 0;
async function select(j) {
  ++previewId;
  void tool.call("stopPreview");
  const previous = selected;
  selected = j;
  if (previous?.row) updateRow(previous);
  if (j?.row) updateRow(j);
  video.pause();
  video.removeAttribute("src");
  video.load();
  $("empty").hidden = false;
  $("preview").disabled = true;
  $("meta").textContent = "Source preview";
  if (!j?.ids) return;
  try {
    const info = await tool.call("probe", j.ids[0]);
    if (j !== selected) return;
    $("meta").textContent = [
      j.name,
      info.video,
      info.width + " × " + info.height,
      info.audio || "No audio",
      info.duration.toFixed(2) + " s",
    ].join(" · ");
    $("preview").disabled = !info.video;
  } catch (e) {
    if (j === selected) $("meta").textContent = e.message;
  }
}
on("preview", async () => {
  const j = selected;
  const request = ++previewId;
  $("preview").disabled = true;
  const play = async (id) => {
    video.src = "stage-media://" + id + "/";
    $("empty").hidden = true;
    await video.play();
  };
  try {
    const direct = await tool.call("direct", j.ids[0]);
    if (request !== previewId) return;
    if (direct) {
      try {
        await play(direct);
        if (request === previewId) statusLine("Playing original");
        return;
      } catch {
        if (request !== previewId) return;
        // Chromium could not decode the original. Use the FFmpeg preview.
      }
    }
    statusLine("Preparing a temporary playback copy…");
    const id = await tool.call("preview", j.ids[0]);
    if (request !== previewId) return;
    await play(id);
    if (request === previewId) statusLine("Playing preview · 640 px maximum");
  } catch (e) {
    if (request === previewId) statusLine(e.message);
  } finally {
    if (request === previewId) $("preview").disabled = false;
  }
});
function add(items, seq = false) {
  if (!items.length) return;
  if (seq) {
    items.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
    jobs.push({
      name: items[0].name + " · " + items.length + " frames",
      ids: items.map((i) => i.id),
      state: "waiting",
    });
  } else
    jobs.push(
      ...items.map((i) => ({ name: i.name, ids: [i.id], state: "waiting" })),
    );
  draw();
  if (!selected) select(jobs[0]);
}
tool.incoming((items) => add(items));
on("add", async () => add(await tool.call("pick")));
on("sequence", async () => add(await tool.call("pick"), true));
window.ondragover = (e) => e.preventDefault();
window.ondrop = async (e) => {
  e.preventDefault();
  try {
    add(await tool.drop([...e.dataTransfer.files]));
  } catch (err) {
    statusLine(err.message);
  }
};
on(
  "folder",
  async () =>
    ($("destination").textContent =
      (await tool.call("folder")) || "Beside originals"),
);
on("reset", async () => {
  await tool.call("reset");
  $("destination").textContent = "Beside originals";
});
on("packs", () => dialog.showModal());
on("close", () => dialog.close());
on("store", () => tool.call("footage"));
on("enqueue", () => {
  for (const url of document
    .querySelector("textarea")
    .value.trim()
    .split(/\s+/)
    .filter(Boolean))
    jobs.push({
      url,
      name: "Footage · " + new URL(url).pathname,
      state: "waiting",
    });
  dialog.close();
  draw();
});
tool.progress((n) => (document.querySelector("progress").value = n));
on("clear", () => {
  jobs = jobs.filter((j) => !j.output);
  if (!jobs.includes(selected)) select(jobs[0]);
  draw();
});
on("retry", () => {
  for (const j of jobs)
    if (j.error) {
      j.error = "";
      j.state = "waiting";
    }
  draw();
});
on("cancel", async () => {
  stop = true;
  await tool.call("cancel");
});
on("run", async () => {
  if (busy) return;
  const options = settings();
  busy = true;
  stop = false;
  $("run").disabled = $("folder").disabled = $("reset").disabled = true;
  $("cancel").disabled = false;
  for (const j of jobs.slice()) {
    if (stop) break;
    if (!jobs.includes(j) || j.state !== "waiting") continue;
    j.state = "running";
    updateRow(j);
    statusLine(j.name);
    document.querySelector("progress").value = 0;
    try {
      j.output = await tool.call(
        j.url ? "pack" : "convert",
        j.url || { ids: j.ids, options },
      );
      j.state = "done";
    } catch (e) {
      j.state = "failed";
      j.error = e.message;
    }
    updateRow(j);
  }
  busy = false;
  $("run").disabled = $("folder").disabled = $("reset").disabled = false;
  $("cancel").disabled = true;
  statusLine(
    (stop ? "Stopped · " : "") +
      jobs.filter((j) => j.output).length +
      " ready · " +
      jobs.filter((j) => j.error).length +
      " failed",
  );
});
