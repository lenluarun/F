"use strict";
act("liveInput", async () => {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const list = $("videoDevice");
  list.replaceChildren(option("", "System default"));
  devices
    .filter((d) => d.kind === "videoinput" && d.deviceId)
    .forEach((d, i) =>
      list.add(option(d.deviceId, d.label || "Video input " + (i + 1))),
    );
  $("inputs").showModal();
});
act("closeInputs", () => $("inputs").close());
act("useInput", async () => {
  cameraEnabled = await stage.camera(true);
  const select = $("videoDevice"),
    l = layer(),
    i = slot();
  l.clips[i] = {
    kind: "camera",
    device: select.value,
    name: select.value ? select.selectedOptions[0].text : "Live camera",
  };
  start(l, i);
  mark();
  deck();
  inspector();
  $("inputs").close();
  say("Starting local video input.");
});
act("stopInputs", async () => {
  cameraEnabled = false;
  for (const [l, tr] of mixer.tracks) {
    if (tr.now.clip.kind === "camera") {
      stop(l);
      continue;
    }
    if (tr.old?.clip.kind === "camera") {
      mixer.release(tr.old);
      tr.old = null;
    }
  }
  await stage.camera(false);
  $("inputs").close();
  say("All camera inputs stopped.");
});
let previewFrame = 0,
  previewMedia = null,
  previewClip = null;
act("previewClip", () => {
  const clip = layer().clips[slot()];
  if (!clip || clip.kind === "camera") return;
  previewClip = clip;
  const box = $("cueScreen");
  box.replaceChildren();
  $("previewTitle").textContent = clip.name;
  const timed = clip.kind === "video" || clip.kind === "audio";
  $("trim").hidden = !timed;
  $("cueHint").textContent = timed
    ? "Silent preview. Set the playback range for this cue in seconds."
    : "Preview only. The program output continues playing.";
  $("inPoint").value = clip.inPoint || 0;
  $("outPoint").value = clip.outPoint ?? "";
  if (clip.kind === "generator") {
    const canvas = el("canvas");
    canvas.width = 480;
    canvas.height = 270;
    box.append(canvas);
    const ctx = canvas.getContext("2d"),
      start = performance.now();
    const draw = (t) => {
      drawPreset(ctx, clip.name, 480, 270, (t - start) / 1000);
      previewFrame = requestAnimationFrame(draw);
    };
    draw(start);
  } else {
    const media =
      clip.kind === "image" ? new Image() : document.createElement(clip.kind);
    previewMedia = media;
    media.crossOrigin = "anonymous";
    media.onerror = () =>
      ($("cueHint").textContent =
        "Could not decode this media. Check the source file and codec.");
    if (timed) {
      media.muted = true;
      media.addEventListener("volumechange", () => {
        if (!media.muted) media.muted = true;
      });
      media.controls = true;
      media.controlsList = "nodownload";
      media.playsInline = true;
      media.addEventListener(
        "loadedmetadata",
        () => {
          if (clip.inPoint && clip.inPoint < media.duration)
            media.currentTime = clip.inPoint;
        },
        { once: true },
      );
    }
    media.src = "stage-media://" + clip.id + "/";
    box.append(media);
    if (timed)
      media.play().catch((e) => ($("cueHint").textContent = e.message));
  }
  $("preview").showModal();
});
act("saveTrim", () => {
  if (!previewClip || !Number.isFinite(previewMedia?.duration)) {
    $("cueHint").textContent = "Wait for the media duration to load.";
    return;
  }
  const limit = previewMedia.duration,
    start = $("inPoint").valueAsNumber,
    end = $("outPoint").value === "" ? null : $("outPoint").valueAsNumber;
  if (
    !Number.isFinite(start) ||
    start < 0 ||
    start >= limit ||
    (end !== null && (!Number.isFinite(end) || end <= start || end > limit))
  ) {
    $("cueHint").textContent =
      "Choose a range between 0 and " +
      limit.toFixed(2) +
      " seconds, with the out point after the in point.";
    return;
  }
  previewClip.inPoint = start;
  previewClip.outPoint = end;
  mark();
  $("preview").close();
  say("Playback range saved.");
});
act("closePreview", () => $("preview").close());
$("preview").onclose = () => {
  cancelAnimationFrame(previewFrame);
  if (previewMedia) {
    previewMedia.onerror = null;
    if (previewMedia instanceof HTMLMediaElement) {
      previewMedia.pause();
      previewMedia.removeAttribute("src");
      previewMedia.load();
    } else previewMedia.removeAttribute("src");
  }
  $("cueScreen").replaceChildren();
  previewClip = null;
  previewMedia = null;
};

act("guide", () => $("help").showModal());
act("closeGuide", () => $("help").close());
