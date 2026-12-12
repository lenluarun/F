const { _electron } = require("playwright-core");
const assert = require("node:assert/strict"),
  fs = require("node:fs/promises"),
  path = require("node:path"),
  os = require("node:os"),
  dgram = require("node:dgram");
(async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "stageworks-")),
    profile = path.join(tmp, "profile");
  const movie = path.join(tmp, "clip.webm"),
    show = path.join(tmp, "Night.stageworks"),
    png = path.join(tmp, "still.png"),
    capture = path.join(tmp, "capture.webm");
  await fs.copyFile(path.join(__dirname, "fixtures", "red-tone.webm"), movie);
  const app = await _electron.launch({
    executablePath: process.argv[2],
    args: [
      ...(process.platform === "linux"
        ? ["--ozone-platform=headless", "--no-sandbox"]
        : []),
      "--user-data-dir=" + profile,
      "--disable-gpu",
      "--use-fake-device-for-media-stream",
    ],
    timeout: 45000,
  });
  let desk;
  try {
    desk = await app.firstWindow();
    desk.setDefaultTimeout(12000);
    const errors = [];
    desk.on("pageerror", (e) => errors.push(String(e)));
    async function click(id) {
      if (await desk.locator("#" + id).isVisible())
        await desk.locator("#" + id).click();
      else await desk.evaluate((id) => studio.command(id), id);
    }
    async function wait(fn, arg) {
      await desk.waitForFunction(fn, arg, { timeout: 15000 });
    }
    async function destination(file) {
      await app.evaluate(({ dialog }, file) => {
        dialog.showSaveDialog = async () => ({
          canceled: false,
          filePath: file,
        });
      }, file);
    }
    async function source(file) {
      await app.evaluate(({ dialog }, file) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [file],
        });
      }, file);
    }
    await wait(
      () =>
        document
          .getElementById("studio-root")
          ?.shadowRoot?.querySelectorAll(".cell")?.length === 40,
    );
    assert.equal(await desk.title(), "Lenlu Stageworks");
    console.log("Demo loaded in installed EXE");
    if (process.env.STAGEWORKS_SCREENSHOT)
      await desk.screenshot({
        path: process.env.STAGEWORKS_SCREENSHOT,
        fullPage: true,
      });
    const ui = desk.locator("#studio-root");
    await ui.locator(".cell").nth(39).waitFor();
    await ui
      .getByRole("button", { name: "Launch column 10", exact: true })
      .click();
    await wait(() => si === 9);
    await ui.getByRole("button", { name: "Sources", exact: true }).click();
    await ui.getByRole("textbox", { name: "Search media" }).fill("Starfield");
    await ui.locator(".asset").dblclick();
    await wait(
      () =>
        layer().clips[slot()].name === "Starfield" && layer().active === slot(),
    );
    await ui
      .getByRole("button", { name: "Layer 1, column 2, Embers", exact: true })
      .click({ modifiers: ["Shift"] });
    await wait(() => li === 0 && si === 1 && show.layers[0].active === 0);
    await ui
      .getByRole("button", { name: "Mute picture Layer 1", exact: true })
      .click();
    await wait(() => show.layers[0].videoMute);
    await ui
      .getByRole("button", { name: "Mute picture Layer 1", exact: true })
      .click();
    await ui
      .getByRole("button", { name: "Launch column 3", exact: true })
      .click();
    await wait(
      () => show.layers[0].active === 2 && show.layers[1].active === 2,
    );
    await click("guide");
    await wait(() => document.querySelector("#help").open);
    await click("closeGuide");
    await desk.evaluate(() => {
      document.getElementById("clockSync").checked = true;
      midiTiming("test", 0xfa, 1000);
      for (let i = 0; i < 49; i++) midiTiming("test", 0xf8, 1000 + i * 25);
      document.getElementById("clockSync").checked = false;
    });
    await wait(() => show.bpm === 100);
    await click("addBank");
    await wait(() => show.bank === 1 && show.banks.length === 2);
    await desk.evaluate(() =>
      studio.assign({ kind: "generator", name: "Helix" }),
    );
    await wait(() => show.layers[0].active === 10);
    await ui.getByLabel("Active deck").selectOption("0");
    await wait(() => show.bank === 0 && show.layers[0].active === 10);
    await click("layerUp");
    await wait(() => li === 1 && show.layers[1].active === 10);
    await click("layerDown");
    await desk.evaluate(() => studio.changeLayer(li, "side", "A"));
    await ui.getByRole("slider", { name: "A/B crossfader" }).fill("1");
    await wait(() => show.cross === 1);
    await desk.evaluate(() => studio.changeLayer(li, "side", "Thru"));
    console.log(
      "Deck changes preserve live clips; layer order and A/B routing verified",
    );
    await click("blackout");
    await wait(
      () => black && mixer.ctx.getImageData(640, 360, 1, 1).data[0] === 0,
    );
    await click("blackout");
    await click("add");
    await wait(() => show.layers.length === 5);
    await click("liveInput");
    await click("useInput");
    await wait(
      () =>
        mixer.media(layer())?.videoWidth > 0 &&
        mixer.tracks.get(layer()).now.clip.kind === "camera",
    );
    await desk.evaluate(
      () =>
        (window.testCameraTrack = mixer
          .media(layer())
          .srcObject.getVideoTracks()[0]),
    );
    await click("liveInput");
    await click("stopInputs");
    await wait(
      () =>
        window.testCameraTrack.readyState === "ended" && layer().active === -1,
    );
    console.log("Synthetic camera frames received and device released");
    await source(movie);
    await click("import");
    await wait(
      () =>
        mixer.media(layer())?.readyState >= 2 &&
        mixer.ctx.getImageData(640, 360, 1, 1).data[0] > 210,
    );
    await click("pause");
    await wait(() => mixer.media(layer()).paused);
    await click("pause");
    const audio = await desk.evaluate(async () => {
      const a = mixer.ac.createAnalyser();
      mixer.bus.connect(a);
      const data = new Uint8Array(a.fftSize);
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 60));
        a.getByteTimeDomainData(data);
        if (data.some((n) => Math.abs(n - 128) > 2)) {
          mixer.bus.disconnect(a);
          return true;
        }
      }
      mixer.bus.disconnect(a);
      return false;
    });
    assert.ok(audio, "Imported movie has audible mixed samples");
    console.log("Real video decoded and mixed audio detected");
    await click("previewClip");
    await wait(() => Number.isFinite(previewMedia?.duration));
    await desk.locator("#leftEdge").fill("0.3");
    await desk.locator("#rightEdge").fill("0.8");
    assert.equal(await desk.locator("#inPoint").inputValue(), "0.3");
    assert.equal(await desk.locator("#outPoint").inputValue(), "0.8");
    await desk.locator("#inPoint").fill("0.2");
    await desk.locator("#outPoint").fill("0.9");
    await click("saveTrim");
    await wait(
      () =>
        layer().clips[0].inPoint === 0.2 &&
        mixer.media(layer()).currentTime >= 0.2 &&
        mixer.media(layer()).currentTime < 0.9,
    );
    await destination(png);
    await click("shot");
    await wait(
      () => document.getElementById("status").textContent === "Snapshot saved.",
    );
    assert.deepEqual(
      [...(await fs.readFile(png)).subarray(0, 8)],
      [137, 80, 78, 71, 13, 10, 26, 10],
    );
    await click("settings");
    await desk.locator("#corners input").first().fill("8");
    await desk.locator("#corners input").first().press("Tab");
    await click("osc");
    await click("closeConfig");
    const sender = dgram.createSocket("udp4"),
      msg = Buffer.alloc(24);
    msg.write("/stage/master");
    msg.write(",f", 16);
    msg.writeFloatBE(0.75, 20);
    await new Promise((resolve, reject) =>
      sender.send(msg, 7000, "127.0.0.1", (e) => (e ? reject(e) : resolve())),
    );
    sender.close();
    await wait(() => show.master === 0.75);
    await click("output");
    await wait(
      () => document.getElementById("output").textContent === "Close output",
    );
    await wait(() => {
      const v = out?.document.querySelector("video");
      if (!v || v.readyState < 2 || !v.videoWidth) return false;
      const c = document.createElement("canvas");
      c.width = 2;
      c.height = 2;
      const g = c.getContext("2d");
      g.drawImage(v, 0, 0, 2, 2);
      return (
        g.getImageData(1, 1, 1, 1).data[0] > 155 &&
        v.style.transform.includes("matrix3d")
      );
    });
    await desk.evaluate(async () => {
      await editScreens();
    });
    await desk
      .locator("#mappingEditor")
      .getByText("+ Slice", { exact: true })
      .click();
    await desk
      .locator("#mappingEditor")
      .getByText("Left half", { exact: true })
      .click();
    await wait(
      () =>
        out.document.querySelector("#slices video")?.readyState >= 2 &&
        out.document.querySelector("#slices div").style.width === "50%",
    );
    await desk
      .locator("#mappingEditor")
      .getByText("Remove", { exact: true })
      .click();
    await desk
      .locator("#mappingEditor")
      .getByText("Done", { exact: true })
      .click();
    await desk.evaluate(() => out.close());
    await wait(() => out === null);
    console.log("OSC, fullscreen output pixels and corner pin verified");
    await click("lighting");
    await desk.selectOption("#artMode", "input");
    await click("applyArt");
    await wait(() => artMode === "input");
    const input = Buffer.alloc(22);
    input.write("Art-Net");
    input.writeUInt16LE(0x5000, 8);
    input.writeUInt16BE(14, 10);
    input.writeUInt16BE(4, 16);
    input.set([180, 160, 0, 0], 18);
    const sourceDMX = dgram.createSocket("udp4");
    await new Promise((resolve, reject) =>
      sourceDMX.send(input, 6454, "127.0.0.1", (e) =>
        e ? reject(e) : resolve(),
      ),
    );
    sourceDMX.close();
    await wait(() => show.master === 180 / 255 && show.cross === 160 / 255);
    await desk.selectOption("#artMode", "off");
    await click("applyArt");
    await wait(
      () => artMode === "off" && !document.getElementById("applyArt").disabled,
    );
    const fixture = dgram.createSocket("udp4");
    try {
      await new Promise((resolve, reject) => {
        fixture.once("error", reject);
        fixture.bind(6454, "127.0.0.1", resolve);
      });
      await desk.selectOption("#artMode", "output");
      await desk.locator("#targetIP").fill("127.0.0.1");
      await desk.locator("#pixels").fill("4");
      const received = new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(Error("Art-Net output timed out")),
          7000,
        );
        fixture.once("message", (b) => {
          clearTimeout(timer);
          resolve(b);
        });
      });
      await click("applyArt");
      const packet = await received;
      assert.equal(packet.readUInt16LE(8), 0x5000);
      assert.equal(packet.readUInt16BE(16), 12);
      assert.ok(
        packet[18] > 130 && packet[19] < 30 && packet[20] < 30,
        "Unexpected RGB fixture data " + packet.subarray(18).toString("hex"),
      );
      await desk.selectOption("#artMode", "off");
      await click("applyArt");
      await wait(
        () =>
          artMode === "off" && !document.getElementById("applyArt").disabled,
      );
    } finally {
      fixture.close();
    }
    await click("closeArt");
    console.log("Art-Net DMX input and sampled RGB output verified");
    await destination(capture);
    await click("record");
    await wait(() => rec?.state === "recording");
    await desk.waitForTimeout(2300);
    await click("record");
    await wait(
      () =>
        document.getElementById("status").textContent === "Recording saved.",
    );
    const bytes = await fs.readFile(capture);
    assert.ok(bytes.length > 1000);
    assert.equal(bytes.readUInt32BE(0), 0x1a45dfa3);
    await destination(show);
    await click("collect");
    await wait(
      () =>
        document.getElementById("status").textContent ===
        "Show and media collected.",
    );
    const disk = JSON.parse(await fs.readFile(show));
    assert.equal(disk.layers.length, 5);
    assert.equal(disk.corners[0][0], 8);
    assert.equal(disk.layers[4].clips[0].inPoint, 0.2);
    assert.equal(disk.layers[4].clips[0].outPoint, 0.9);
    const rel = disk.layers[4].clips[0].file;
    assert.ok(!path.isAbsolute(rel));
    assert.deepEqual(
      await fs.readFile(path.resolve(tmp, rel)),
      await fs.readFile(movie),
    );
    await fs.unlink(movie);
    await click("newShow");
    await wait(() => show.layers.length === 1);
    await source(show);
    await click("open");
    await wait(
      () =>
        show.layers.length === 5 &&
        mixer.media(show.layers[4])?.readyState >= 2 &&
        mixer.ctx.getImageData(640, 360, 1, 1).data[0] > 155,
    );
    await click("add");
    await source(capture);
    await click("import");
    await wait(
      () =>
        mixer.media(layer())?.readyState >= 2 &&
        mixer.media(layer()).videoWidth === show.width,
    );
    console.log("Recorded WebM reopened as a playable clip");
    assert.deepEqual(errors, []);
    console.log(
      "Snapshot, recording, collected assets and show reopen verified",
    );
  } catch (error) {
    if (desk)
      console.error(
        "Desk status:",
        await desk
          .locator("#status")
          .textContent({ timeout: 2000 })
          .catch(() => ""),
      );
    throw error;
  } finally {
    await app
      .evaluate(({ dialog }) => {
        dialog.showMessageBoxSync = () => 1;
      })
      .catch(() => {});
    await app.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
