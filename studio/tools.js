"use strict";
const panel = document.createElement("dialog");
panel.id = "tools";
document.body.append(panel);
function disconnectFFT() {
  if (mixer.ltc) mixer.ltc.port.onmessage = null;
  mixer.ltc = null;
  lastCode = -1;
  mixer.mic?.disconnect();
  mixer.input?.getTracks().forEach((track) => track.stop());
  mixer.input = mixer.mic = mixer.external = null;
  if (panel.open) openTools();
}
function openTools() {
  const l = layer(),
    clip = l.clips[slot()];
  panel.replaceChildren();
  const bar = el("div", "bar");
  bar.append(
    el("h2", "", l.name + " · Performance tools"),
    el("span", "push"),
    button("Done", () => panel.close(), "accent"),
  );
  panel.append(bar);
  const grid = el("div", "toolGrid");
  panel.append(grid);
  function section(name) {
    const section = el("fieldset");
    section.append(el("legend", "", name));
    grid.append(section);
    return section;
  }
  function control(section, name, obj, key, values, update) {
    const row = el("label", "", name);
    const slider = typeof values === "number";
    const field = el(slider ? "input" : "select");
    if (slider) {
      field.type = "range";
      field.min = 0;
      field.max = values;
      field.step = 0.01;
    } else for (const v of values) field.add(option(v, v));
    field.value = obj[key];
    field.oninput = () => {
      obj[key] =
        slider || typeof values[0] === "number"
          ? Number(field.value)
          : field.value;
      mark();
      update?.();
    };
    row.append(field);
    section.append(row);
  }
  function effect(section, obj) {
    control(section, "Shader", obj, "look", looks);
    control(section, "Amount", obj, "amount", 1);
  }
  const playback = section("Clip · " + (clip?.name ?? "Empty"));
  if (clip) {
    const p = (clip.params ??= {});
    Object.assign(p, readLook(p));
    if (clip.kind === "video" || clip.kind === "audio") {
      p.sync ??= 0;
      control(
        playback,
        "Fit to beats · 0 free",
        p,
        "sync",
        [0, 1, 2, 4, 8, 16, 32, 64, 128, 256],
      );
      if (clip.kind === "video") {
        p.direction ??= "Forward";
        control(playback, "Playback", p, "direction", [
          "Forward",
          "Reverse",
          "Ping pong",
          "Random",
        ]);
        playback.append(
          el("p", "", "Reverse, ping pong and random seek silently."),
        );
      }
    }
    const code = el("input");
    code.placeholder = "HH:MM:SS:FF";
    code.value = clip.ltc || "";
    code.onchange = () => {
      if (!code.value || validTimecode(code.value)) {
        clip.ltc = code.value;
        mark();
      } else {
        code.value = clip.ltc || "";
        say("Enter non-drop HH:MM:SS:FF", true);
      }
    };
    const row = el("label", "", "LTC trigger");
    row.append(code);
    playback.append(row);
    effect(playback, p);
    playback.append(
      button("Reset transform and fill", () => {
        Object.assign(p, { panX: 0, panY: 0, zoom: 1, rotate: 0 });
        Object.assign(l, {
          fit: "cover",
          zoom: 1,
          panX: 0,
          panY: 0,
          rotate: 0,
        });
        mark();
        inspector();
      }),
    );
  }
  const layerFX = section("Layer");
  effect(layerFX, l.effect);
  const mod = section("Layer modulation");
  control(mod, "Parameter", l.mod, "target", Object.keys(FX));
  control(mod, "Source", l.mod, "wave", waves);
  control(
    mod,
    "Cycle in beats",
    l.mod,
    "beats",
    [0.125, 0.25, 0.5, 1, 2, 4, 8, 16, 32, 64],
  );
  control(mod, "Depth", l.mod, "depth", 1);
  const inputButton = button(
    mixer.input ? "Disconnect external FFT" : "Connect FFT and LTC input",
    async () => {
      inputButton.disabled = true;
      try {
        if (mixer.input) {
          mixer.input.getTracks().forEach((track) => track.stop());
          disconnectFFT();
        } else {
          mixer.audio();
          await stage.audioInput(true);
          mixer.input = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: false,
              autoGainControl: false,
              noiseSuppression: false,
            },
          });
          mixer.external = mixer.ac.createAnalyser();
          mixer.external.fftSize = 512;
          mixer.mic = mixer.ac.createMediaStreamSource(mixer.input);
          mixer.mic.connect(mixer.external);
          mixer.ltcModule ??= mixer.ac.audioWorklet.addModule("ltc-worklet.js");
          await mixer.ltcModule;
          attachLTC();
          mixer.input.getAudioTracks()[0].onended = disconnectFFT;
        }
      } catch (e) {
        disconnectFFT();
        say(e.message, true);
      } finally {
        await stage.audioInput(false);
        if (panel.open) openTools();
      }
    },
  );
  const status = el(
    "p",
    "",
    mixer.ltc
      ? "Listening for LTC"
      : "Use the default audio input for FFT and LTC.",
  );
  status.id = "ltcStatus";
  mod.append(inputButton, status);
  const group = section("Group");
  control(group, "Membership · 0 off", l, "group", [0, 1, 2, 3, 4], openTools);
  if (l.group) {
    const g = show.groups[l.group - 1];
    control(group, "Shared opacity", g, "opacity", 1);
    effect(group, g);
    group.append(
      button("Eject group", () => {
        for (const member of show.layers)
          if (member.group === l.group) stop(member);
        openTools();
      }),
    );
  }
  effect(section("Composition"), show.effect);
  const notes = section("Show notes");
  const area = el("textarea");
  area.value = show.notes;
  area.maxLength = 16000;
  area.placeholder = "Set list, cue notes or instructions";
  area.oninput = () => {
    show.notes = area.value;
    mark();
  };
  notes.append(area);
  const mapping = section("Program alignment");
  control(mapping, "Overlay", show.map, "overlay", [
    "Off",
    "8 × 8 grid",
    "Test card",
  ]);
  control(mapping, "Mask", show.map, "mask", [
    "Off",
    "Circle",
    "Square",
    "Triangle",
    "Heart",
  ]);
  control(mapping, "Left feather", show.map, "left", 0.5);
  control(mapping, "Right feather", show.map, "right", 0.5);
  const keys = section("Keyboard map");
  keys.append(
    el(
      "p",
      "",
      "One key per column, from 1 to 10. B is reserved for blackout.",
    ),
  );
  const input = el("input");
  input.maxLength = 10;
  input.value = show.keys;
  input.onchange = () => {
    const value = input.value.toLowerCase();
    if (validKeys(value)) {
      show.keys = value;
      mark();
      input.setCustomValidity("");
    } else {
      input.setCustomValidity(
        "Enter ten different letters or digits, excluding B.",
      );
      input.reportValidity();
      input.value = show.keys;
    }
  };
  keys.append(input);
  apiPanel(section);
  if (!panel.open) panel.showModal();
}
const toolsButton = button("Performance tools", openTools);
toolsButton.id = "performanceTools";
toolsButton.hidden = true;
document.body.append(toolsButton);
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.shiftKey && e.code === "KeyD") {
    e.preventDefault();
    closeScreens();
  }
});
let network = null,
  api = null;
function sendState() {
  if (!api && !network?.url) return;
  const data = {
    master: show.master,
    cross: show.cross,
    volume: show.volume,
    bpm: show.bpm,
    blackout: black,
    deck: show.bank + 1,
    layers: show.layers.map((l) => ({
      opacity: l.opacity,
      active: l.active < 0 ? null : (l.active % COLUMNS) + 1,
    })),
  };
  if (api) stage.controlState(data);
  if (network?.url) stage.remoteState(data);
}
function handleCommand({ action, value }) {
  if (action === "column") launchColumn(value - 1);
  else if (action === "blackout") blackout(value);
  else if (["master", "cross", "volume", "bpm"].includes(action))
    window.studio.changeShow(action, value);
  else window.studio.transport(action);
}
stage.onCommand((c) => {
  if (api) handleCommand(c);
});
stage.onRemote((c) => {
  if (network?.url) {
    handleCommand(c);
    sendState();
  }
});
setInterval(sendState, 250);
function apiPanel(section) {
  const box = section("Local REST and WebSocket control");
  const toggle = button(
    api ? "Stop server" : "Start on 127.0.0.1",
    async () => {
      toggle.disabled = true;
      try {
        api = await stage.control(!api);

        if (api) {
          sendState();
        }
        if (panel.open) openTools();
      } catch (e) {
        toggle.disabled = false;
        say(e.message, true);
      }
    },
  );
  box.append(toggle);
  if (api) {
    const secret = el("input");
    secret.type = "password";
    secret.value = api.token;
    secret.readOnly = true;
    secret.onclick = () => secret.select();
    box.append(
      el("p", "", "Port " + api.port + " · Select and copy the bearer token"),
      secret,
    );
  }
}
let lastCode = -1;
function attachLTC() {
  const node = new AudioWorkletNode(mixer.ac, "stageworks-ltc", {
    numberOfOutputs: 0,
  });
  mixer.ltc = node;
  mixer.mic.connect(node);
  node.port.onmessage = ({ data }) => {
    if (node !== mixer.ltc || lastCode === data) return;
    lastCode = data;
    const code = [
      Math.floor(data / 360000),
      Math.floor(data / 6000) % 60,
      Math.floor(data / 100) % 60,
      data % 100,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    const status = $("ltcStatus");
    if (status) status.textContent = "LTC " + code;
    for (const l of show.layers) {
      const index = l.clips.findIndex(
        (c, i) => Math.floor(i / COLUMNS) === show.bank && c?.ltc === code,
      );
      if (index >= 0) {
        start(l, index);
        deck();
        inspector();
      }
    }
  };
}
