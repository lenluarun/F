"use strict";
let artMode = "off",
  artTimer = null,
  artLast = [];
function lightingForm() {
  const mode = $("artMode").value;
  $("bindLabel").hidden = mode !== "input";
  $("targetLabel").hidden = $("countLabel").hidden = mode !== "output";
  $("universe").disabled = mode === "off";
  $("artHint").textContent =
    mode === "input"
      ? "Channel 1 sets master, 2 crossfades, 3 enables blackout at 128, and 4 cues columns with values 1–10. Channels 5–12 fade layers from bottom to top."
      : mode === "output"
        ? "Samples the middle row of the program left to right. Each pixel uses three consecutive channels (RGB)."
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
    await stage.lighting({ mode, count, universe, host });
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
      strip.width = count;
      strip.height = 1;
      const ctx = strip.getContext("2d", { willReadFrequently: true });
      let sending = false;
      artTimer = setInterval(async () => {
        if (sending) return;
        sending = true;
        try {
          const src = $("program");
          ctx.drawImage(
            src,
            0,
            Math.floor(src.height / 2),
            src.width,
            1,
            0,
            0,
            count,
            1,
          );
          const rgba = ctx.getImageData(0, 0, count, 1).data,
            rgb = new Uint8Array(count * 3);
          for (let i = 0; i < count; i++)
            rgb.set(rgba.subarray(i * 4, i * 4 + 3), i * 3);
          await stage.pixels(rgb);
        } catch (e) {
          stopSampling();
          $("artStatus").textContent = e.message;
        } finally {
          sending = false;
        }
      }, 50);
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
    $("cross").value = show.cross;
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
