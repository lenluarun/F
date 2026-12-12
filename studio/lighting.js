"use strict";
let artMode = "off",
  artTimer = null,
  artLast = [];
function lightingForm() {
  const mode = $("artMode").value;
  $("bindLabel").hidden = mode !== "input";
  $("patch").hidden =
    $("targetLabel").hidden =
    $("countLabel").hidden =
      mode !== "output";
  $("universe").disabled = mode === "off";
  $("artHint").textContent =
    mode === "input"
      ? "Channel 1 sets master, 2 crossfades, 3 enables blackout at 128, and 4 cues columns with values 1–10. Channels 5–12 fade layers from bottom to top."
      : mode === "output"
        ? "Samples pixel centers. Patching continues in consecutive universes with whole pixels. Use a dedicated unicast network for large arrays."
        : "Choose input for a lighting console or output for an RGB fixture.";
}
act("lighting", async () => {
  const list = await stage.interfaces(),
    select = $("bindAddress"),
    saved = select.value;
  select.replaceChildren(...list.map((ip) => option(ip, ip)));
  if (list.includes(saved)) select.value = saved;
  lightingForm();
  $("art").showModal();
});
$("artMode").onchange = lightingForm;
act("closeArt", () => $("art").close());
function stopSampling() {
  clearInterval(artTimer);
  artTimer = null;
  artMode = "off";
  artLast = [];
}
stage.onLightingError((reason) => {
  stopSampling();
  $("artStatus").textContent = reason;
  say("Art-Net · " + reason, true);
});
act("applyArt", async () => {
  const mode = $("artMode").value,
    count = $("pixels").valueAsNumber,
    universe = $("universe").valueAsNumber,
    host =
      mode === "input" ? $("bindAddress").value : $("targetIP").value.trim();
  stopSampling();
  $("applyArt").disabled = true;
  try {
    const order = $("colorOrder").value,
      channels = order.length,
      gamma = activeFixture?.gamma || 1,
      tail = activeFixture?.static.map((c) => c.value) || [];
    const columns = $("fixtureCols").valueAsNumber || count,
      delay = $("artDelay").valueAsNumber;
    if (
      mode === "output" &&
      (!Number.isInteger(columns) ||
        columns < 1 ||
        columns > count ||
        !Number.isInteger(delay) ||
        delay < 0 ||
        delay > 250)
    )
      throw Error("Check the grid columns and delay.");
    await stage.lighting({
      mode,
      count,
      universe,
      host,
      channels,
      extra: tail.length,
      sync: $("artSync").checked,
    });
    artMode = mode;
    $("artStatus").textContent =
      mode === "off"
        ? "Off"
        : (mode === "input" ? "Listening on " : "Sending to ") +
          host +
          " · Universe " +
          universe;
    if (mode === "output") {
      const strip = el("canvas");
      strip.width = columns;
      strip.height = Math.ceil(count / columns);
      const frames = [];
      $("artStatus").textContent +=
        " – " +
        (universe +
          Math.ceil(
            (count * channels + tail.length) /
              (Math.floor(512 / channels) * channels),
          ) -
          1);
      const ctx = strip.getContext("2d", { willReadFrequently: true });
      let sending = false;
      artTimer = setInterval(
        async () => {
          if (sending) return;
          sending = true;
          try {
            const src = $("program");
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(src, 0, 0, columns, strip.height);
            const rgba = ctx.getImageData(0, 0, columns, strip.height).data;
            const pixels = new Uint8ClampedArray(
              count * channels + tail.length,
            );
            pixels.set(tail, count * channels);
            const gain = Number($("artGain").value),
              contrast = Number($("artContrast").value);
            for (let i = 0; i < count; i++) {
              const row = Math.floor(i / columns),
                length = Math.min(columns, count - row * columns);
              const index =
                $("snake").checked && row % 2
                  ? row * columns + length - 1 - (i % columns)
                  : i;
              const offset =
                ($("artFlip").checked ? count - 1 - i : i) * channels;
              const [r, g, b] = [0, 1, 2].map((k) =>
                Math.max(
                  0,
                  ((rgba[index * 4 + k] - 128) * contrast + 128) * gain,
                ),
              );
              const white = order === "RGBW" ? Math.min(r, g, b) : 0;
              const values = {
                R: r - white,
                G: g - white,
                B: b - white,
                W: white,
                A: rgba[index * 4 + 3],
                L: 0.2126 * r + 0.7152 * g + 0.0722 * b,
              };
              for (let k = 0; k < channels; k++)
                pixels[offset + k] =
                  255 * Math.pow(Math.min(1, values[order[k]] / 255), gamma);
            }
            const now = performance.now();
            frames.push({ time: now + delay, pixels });
            let due;
            while (frames.length && frames[0].time <= now) due = frames.shift();
            if (due) await stage.pixels(new Uint8Array(due.pixels.buffer));
          } catch (e) {
            stopSampling();
            $("artStatus").textContent = e.message;
          } finally {
            sending = false;
          }
        },
        1000 / Number($("artRate").value),
      );
    }
  } catch (e) {
    $("artStatus").textContent = e.message;
  } finally {
    $("applyArt").disabled = false;
  }
});
stage.onLevels((values) => {
  if (artMode !== "input") return;
  if (values[0] !== artLast[0]) master(values[0] / 255);
  if (values[1] !== artLast[1]) {
    show.cross = values[1] / 255;
    mark();
  }
  if (values.length >= 3 && values[2] !== artLast[2])
    blackout(values[2] >= 128);
  if (
    values.length >= 4 &&
    values[3] !== artLast[3] &&
    values[3] >= 1 &&
    values[3] <= 10
  )
    launchColumn(values[3] - 1);
  let changed = false;
  for (let i = 0; i < show.layers.length && 4 + i < values.length; i++)
    if (artLast[4 + i] !== values[4 + i]) {
      show.layers[i].opacity = values[4 + i] / 255;
      changed = true;
    }
  if (changed) {
    mark();
    inspector();
  }
  artLast = values;
});
