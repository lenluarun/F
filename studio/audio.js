"use strict";
const audioPrefs = {
  rate: 48000,
  buffer: 512,
  output: "",
  preview: "",
  input: "",
  fft: "",
  delay: 0,
  gain: 0,
  masterPair: 0,
  previewPair: 0,
  fps: 30,
  ltc1: 1,
  ltc2: 0,
  plugins: [],
  ...JSON.parse(localStorage.getItem("audio-prefs") || "{}"),
};
function audioContext() {
  try {
    return new AudioContext({
      sampleRate: audioPrefs.rate,
      latencyHint: audioPrefs.buffer / audioPrefs.rate,
    });
  } catch {
    return new AudioContext();
  }
}
// Keep monitoring routes downstream of the recording tap.
async function routeOutput(ac, source, sink, pair) {
  if (ac.setSinkId && sink !== ac.sinkId) await ac.setSinkId(sink);
  const dest = ac.destination;
  if (pair + 2 > dest.maxChannelCount && pair)
    throw Error("The device does not expose that output pair.");
  source.disconnect();
  if (!pair) {
    source.connect(dest);
    return;
  }
  dest.channelCount = pair + 2;
  const split = ac.createChannelSplitter(2),
    merge = ac.createChannelMerger(pair + 2);
  source.connect(split);
  split.connect(merge, 0, pair);
  split.connect(merge, 1, pair + 1);
  merge.connect(dest);
}
function routeMaster() {
  mixer.delay.delayTime.setTargetAtTime(
    audioPrefs.delay / 1000,
    mixer.ac.currentTime,
    0.01,
  );
  return routeOutput(
    mixer.ac,
    mixer.delay,
    audioPrefs.output,
    audioPrefs.masterPair,
  );
}
let cueContext, cueBus;
studio.routePreview = (media) => {
  if (!cueContext) {
    cueContext = audioContext();
    cueBus = cueContext.createGain();
    cueBus.connect(cueContext.destination);
    routeOutput(
      cueContext,
      cueBus,
      audioPrefs.preview,
      audioPrefs.previewPair,
    ).catch((e) => say(e.message, true));
  }
  const source = cueContext.createMediaElementSource(media);
  source.connect(cueBus);
  return () => source.disconnect();
};
async function connectAudio() {
  disconnectFFT();
  mixer.audio();
  const capture = (id) =>
    navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: id ? { exact: id } : undefined,
        channelCount: { ideal: Math.max(2, audioPrefs.ltc1, audioPrefs.ltc2) },
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
  await stage.audioInput(true);
  try {
    mixer.input = await capture(audioPrefs.input);
    mixer.mic = mixer.ac.createMediaStreamSource(mixer.input);
    if (audioPrefs.fft && audioPrefs.fft !== audioPrefs.input)
      mixer.fftStream = await capture(audioPrefs.fft);
    mixer.external = mixer.ac.createAnalyser();
    mixer.external.fftSize = 512;
    mixer.fftGain = mixer.ac.createGain();
    mixer.fftGain.gain.value = 10 ** (audioPrefs.gain / 20);
    mixer.fftSource = mixer.fftStream
      ? mixer.ac.createMediaStreamSource(mixer.fftStream)
      : mixer.mic;
    mixer.fftSource.connect(mixer.fftGain).connect(mixer.external);
    mixer.ltcModule ??= mixer.ac.audioWorklet.addModule("ltc-worklet.js");
    await mixer.ltcModule;
    const split = mixer.ac.createChannelSplitter(8);
    mixer.mic.connect(split);
    for (const n of new Set([audioPrefs.ltc1, audioPrefs.ltc2]))
      if (n) attachLTC(split, n - 1);
    for (const stream of [mixer.input, mixer.fftStream])
      if (stream) stream.getAudioTracks()[0].onended = disconnectFFT;
  } catch (e) {
    disconnectFFT();
    throw e;
  } finally {
    await stage.audioInput(false);
  }
}
function audioPreferences() {
  const box = el("dialog", "prefs audioSettings"),
    status = el("p"),
    devices = {};
  document.body.append(box);
  box.onclose = () => box.remove();
  const pendingPrefs = structuredClone(audioPrefs);
  function field(title, key, options) {
    const row = el("label", "field", title),
      x = el(options ? "select" : "input");
    if (options)
      for (const v of options)
        x.add(Array.isArray(v) ? option(...v) : option(v, v));
    else
      Object.assign(x, {
        type: "range",
        min: key === "gain" ? -24 : key === "buffer" ? 64 : 0,
        max: key === "gain" ? 24 : key === "buffer" ? 2048 : 500,
        step: key === "buffer" ? 64 : 1,
      });
    x.value = pendingPrefs[key];
    x.oninput = () => {
      pendingPrefs[key] =
        typeof audioPrefs[key] === "number" ? +x.value : x.value;
    };
    row.append(x);
    box.append(row);
    return x;
  }
  async function scan() {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      for (const [key, x] of Object.entries(devices)) {
        const kind = ["input", "fft"].includes(key)
          ? "audioinput"
          : "audiooutput";
        x.replaceChildren(
          option("", key === "fft" ? "Same as input" : "System default"),
        );
        for (const d of list.filter((d) => d.kind === kind && d.deviceId))
          x.add(option(d.deviceId, d.label || kind + " " + x.length));
        x.value = pendingPrefs[key];
      }
      status.textContent =
        "Hardware refreshed. Connect the input to authorize device labels.";
    } catch (e) {
      status.textContent = e.message;
    }
  }
  box.append(
    el("h2", "", "Audio Preferences"),
    button("Close", () => box.close()),
    el(
      "p",
      "",
      "Uses devices exposed by the system audio driver. Sample rate and buffer are requests for the next launch.",
    ),
    button("Refresh", scan),
  );
  for (const [key, label] of [
    ["output", "Audio Output Device"],
    ["preview", "Preview Output Device"],
    ["input", "Audio Input Device"],
  ])
    devices[key] = field(label, key, []);
  const pairs = [
    [0, "1 – 2"],
    [2, "3 – 4"],
    [4, "5 – 6"],
    [6, "7 – 8"],
  ];
  field("Master Output Channels", "masterPair", pairs);
  field("Preview Output Channels", "previewPair", pairs);
  field("Master Output Delay (ms)", "delay");
  field("Buffer Size (samples)", "buffer");
  field("Sample Rate (Hz)", "rate", [44100, 48000, 96000]);
  devices.fft = field("External Audio FFT Input", "fft", []);
  field("FFT Input Gain (dB)", "gain");
  field("SMPTE framerate", "fps", [23.976, 24, 25, 29.97, 30]);
  for (const n of [1, 2])
    field("SMPTE Input " + n, "ltc" + n, [[0, "Off"], 1, 2, 3, 4, 5, 6, 7, 8]);
  const dirs = el("select");
  dirs.size = 3;
  dirs.style.width = "100%";
  const populate = () =>
    dirs.replaceChildren(
      ...pendingPrefs.plugins.map(({ dir, plugins }) =>
        option(dir, dir + " · " + plugins.length + " candidates"),
      ),
    );
  populate();
  box.append(
    el("h3", "", "VST2 / VST3 directories · scan only"),
    dirs,
    button("+ Scan folder", async () => {
      try {
        const found = await stage.plugins();
        if (found) {
          pendingPrefs.plugins = pendingPrefs.plugins.filter(
            (p) => p.dir !== found.dir,
          );
          pendingPrefs.plugins.push(found);
          populate();
          status.textContent = found.plugins.join(", ") || "No plug-ins found.";
        }
      } catch (e) {
        status.textContent = e.message;
      }
    }),
    button("−", () => {
      if (dirs.selectedIndex >= 0)
        pendingPrefs.plugins.splice(dirs.selectedIndex, 1);
      populate();
    }),
    status,
  );
  async function apply(connect) {
    const old = { ...audioPrefs };
    try {
      Object.assign(audioPrefs, pendingPrefs);
      mixer.audio();
      await routeMaster();
      if (cueContext)
        await routeOutput(
          cueContext,
          cueBus,
          audioPrefs.preview,
          audioPrefs.previewPair,
        );
      if (connect || mixer.input) await connectAudio();
      localStorage.setItem("audio-prefs", JSON.stringify(audioPrefs));
      await scan();
      status.textContent =
        "Saved · " +
        mixer.ac.sampleRate +
        " Hz active" +
        (mixer.input ? " · Listening" : "");
    } catch (e) {
      Object.assign(audioPrefs, old);
      if (mixer.ac) await routeMaster().catch(() => {});
      status.textContent = e.message;
    }
  }
  box.append(
    button("Save", () => apply(false), "accent"),
    button("Save & connect input", () => apply(true)),
    button("Disconnect", () => {
      disconnectFFT();
      status.textContent = "Input disconnected.";
    }),
  );
  box.showModal();
  scan();
}
const audioButton = button("Audio Preferences", audioPreferences);
audioButton.id = "audioPreferences";
audioButton.hidden = true;
document.body.append(audioButton);
