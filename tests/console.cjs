const { _electron } = require("playwright-core");
const assert = require("node:assert/strict"),
  fs = require("node:fs/promises"),
  path = require("node:path"),
  os = require("node:os");
(async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "stageworks-studio-"));
  const args = ["--user-data-dir=" + tmp];
  if (process.platform === "linux")
    args.push("--no-sandbox", "--ozone-platform=headless");
  if (process.env.STUDIO_SOFTWARE_GPU)
    args.push(
      "--enable-unsafe-webgpu",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--use-webgpu-adapter=swiftshader",
    );
  if (!process.env.STUDIO_SOFTWARE_GPU && process.platform === "linux")
    args.push("--disable-gpu");
  if (process.env.TEST_GL)
    args.push("--enable-unsafe-swiftshader", "--use-angle=swiftshader");
  const app = await _electron.launch({
    executablePath: process.argv[2],
    args,
    timeout: 60000,
  });
  try {
    const desk = await app.firstWindow();
    desk.setDefaultTimeout(15000);
    const faults = [];
    desk.on("pageerror", (e) => faults.push(e.message));
    desk.on("console", (m) => {
      if (m.type() === "error")
        console.log("Renderer:", m.text().slice(0, 280));
    });
    const part = desk.locator("#studio-root");
    await part.locator(".cell").last().waitFor({ timeout: 45000 });
    await desk.setViewportSize({ width: 1920, height: 1080 });
    await part
      .getByRole("button", { name: "Phase tunnel.webm", exact: false })
      .last()
      .waitFor();
    await desk.waitForTimeout(1000);
    const bounds = await desk.evaluate(() => {
      const r = document.querySelector("#studio-root").shadowRoot;
      const all = (s) => [...r.querySelectorAll(s)];
      return {
        bands: [...r.querySelector(".desk").children].map((n) =>
          Math.round(n.getBoundingClientRect().height),
        ),
        dock: all(".dock>section").map((x) =>
          Math.round(x.getBoundingClientRect().width),
        ),
        cells: all(".cell").length,
        overflow: document.documentElement.scrollHeight > innerHeight,
      };
    });
    assert.deepEqual(bounds, {
      bands: [24, 44, 428, 56, 504, 24],
      dock: [464, 480, 512, 464],
      cells: 40,
      overflow: false,
    });
    console.log("Verified 1920×1080 six-band geometry and dock seams.");
    if (process.env.STAGEWORKS_SCREENSHOT)
      await desk.screenshot({ path: process.env.STAGEWORKS_SCREENSHOT });
    await desk.setViewportSize({ width: 1280, height: 720 });
    // Solid 16:9 inputs isolate composition from decoder and display timing.
    const playback = await desk.evaluate(() => {
      const desk = new Mixer(document.createElement("canvas"), (err) => {
        throw Error(err);
      });
      const scene = normalize(demo()),
        [a, b] = scene.layers;
      const solid = (color) => {
        const canvas = document.createElement("canvas");
        canvas.width = 320;
        canvas.height = 180;
        const context = canvas.getContext("2d");
        context.fillStyle = color;
        context.fillRect(0, 0, 320, 180);
        return {
          clip: { kind: "image" },
          el: Object.assign(canvas, {
            complete: true,
            naturalWidth: 320,
            naturalHeight: 180,
          }),
          phase: 0,
          updated: 0,
        };
      };
      const red = solid("#ff0000"),
        blue = solid("#0000ff");
      desk.tracks.set(a, { now: red });
      b.opacity = 0.5;
      b.blend = "source-over";
      const track = { now: blue };
      desk.tracks.set(b, track);
      const pixel = (t, x = 1800) => {
        desk.frame(scene, false, t);
        return [...desk.ctx.getImageData(x, 1000, 1, 1).data];
      };
      const mixed = pixel(1000);
      const dimensions = [
        desk.canvas.width,
        desk.canvas.height,
        desk.stack.canvas.width,
      ];
      scene.master = 0;
      const dark = pixel(1010);
      scene.master = 1;
      b.videoMute = true;
      const muted = pixel(1020);
      const phase = blue.phase;
      b.videoMute = false;
      b.panX = 0.5;
      const left = pixel(1030, 100);
      b.panX = 0;
      b.opacity = 1;
      Object.assign(track, {
        old: solid("#ff0000"),
        launched: 1040,
        start: 1040,
        duration: 200,
        awaitingFrame: true,
      });
      blue.el.complete = false;
      const waiting = pixel(1200);
      blue.el.complete = true;
      const halfway = pixel(1300);
      const done = pixel(1400);
      return {
        mixed,
        dimensions,
        dark,
        muted,
        phase,
        left,
        waiting,
        halfway,
        done,
        released: !track.old,
      };
    });
    assert.deepEqual(playback.dimensions, [1920, 1080, 320]);
    for (const rgba of [playback.mixed, playback.halfway]) {
      assert.ok(
        Math.abs(rgba[0] - 128) <= 2 &&
          Math.abs(rgba[2] - 128) <= 2 &&
          rgba[1] === 0,
        JSON.stringify(rgba),
      );
    }
    for (const rgba of [playback.muted, playback.left, playback.waiting])
      assert.deepEqual(rgba, [255, 0, 0, 255]);
    assert.ok(playback.phase > 1.01 && playback.released);
    assert.deepEqual(playback.done, [0, 0, 255, 255]);
    assert.deepEqual(playback.dark, [0, 0, 0, 255]);
    console.log(
      "Verified scaled composition, transforms, hidden transport and decoder hand-off.",
    );
    // Keep the software adapter responsive while exercising the same production pipeline.
    await desk.evaluate(() => {
      show.width = 640;
      show.frameRate = 30;
    });
    assert.equal(
      await desk.evaluate(
        () =>
          document.documentElement.scrollWidth === innerWidth &&
          document.documentElement.scrollHeight === innerHeight,
      ),
      true,
    );
    await desk.evaluate(
      async (enabled) =>
        mixer.configureGPU(enabled ? "high-performance" : "off", true),
      !!(process.env.STUDIO_SOFTWARE_GPU || process.env.STUDIO_REQUIRE_GPU),
    );
    await part.getByRole("textbox", { name: "Search media" }).fill("phase");
    assert.equal(await part.locator(".asset").count(), 1);
    await part.locator(".asset").dragTo(
      part.getByRole("button", {
        name: "Layer 4, column 10, empty",
        exact: true,
      }),
    );
    await desk.waitForFunction(
      () =>
        show.layers[3].active === 9 &&
        mixer.media(show.layers[3])?.readyState >= 2,
    );
    await desk.waitForFunction(
      () => mixer.tracks.get(show.layers[3])?.now.frames?.frames?.length > 0,
      undefined,
      { timeout: 20000 },
    );
    console.log(
      "Local WebM demuxed and decoded to renderer-owned VideoFrames.",
    );
    await part
      .getByRole("button", { name: "Transport pause", exact: true })
      .click();
    assert.ok(
      await desk.evaluate(() =>
        [...mixer.tracks.values()].every((tr) => tr.paused),
      ),
    );
    await part
      .getByRole("button", { name: "Transport play", exact: true })
      .click();
    await part
      .getByRole("button", { name: "Effects", exact: true })
      .first()
      .click();
    await part
      .getByRole("slider", { name: "Hue shift", exact: true })
      .fill("80");
    await desk.waitForFunction(
      () => show.layers[3].hue === 80 && mixer.backend === "Canvas 2D",
    );
    await part
      .getByRole("slider", { name: "Hue shift", exact: true })
      .fill("0");
    await part
      .getByRole("button", { name: "Composition", exact: true })
      .nth(1)
      .click();
    await part
      .getByRole("button", {
        name: "Layer 3, column 2, Pulse 120.wav",
        exact: true,
      })
      .click();
    await desk.waitForFunction(
      () =>
        mixer.stereo?.rms?.some((n) => n > -50) &&
        mixer.stereo.peak[0] >= mixer.stereo.rms[0],
    );
    console.log("Stereo AudioWorklet reports live RMS and intersample peaks.");
    if (process.env.STUDIO_REQUIRE_GPU)
      await desk.waitForFunction(() => mixer.backend === "WebGPU", undefined, {
        timeout: 10000,
      });
    console.log("Active renderer:", await desk.evaluate(() => mixer.backend));
    if (await desk.evaluate(() => mixer.backend === "WebGPU")) {
      // Directly compare production WGSL blend/transform pixels on known RGB patches.
      const values = await desk.evaluate(() => {
        const make = (color) => {
          let c = document.createElement("canvas");
          c.width = c.height = 16;
          let ctx = c.getContext("2d");
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 16, 16);
          return c;
        };
        const base = make("rgb(80,100,120)"),
          top = make("rgb(100,40,20)"),
          probe = make("black"),
          g = mixer.gpu,
          ctx = probe.getContext("2d"),
          params = { opacity: 1, panX: 0, panY: 0, zoom: 1, angle: 0 };
        return ["source-over", "lighter", "multiply", "screen", "overlay"].map(
          (blend) => {
            g.begin(16, 16);
            g.layer(base, { ...params, blend: "source-over" }, 16, 16);
            g.layer(top, { ...params, blend }, 16, 16);
            g.finish();
            ctx.drawImage(g.canvas, 0, 0);
            return [...ctx.getImageData(8, 8, 1, 1).data].slice(0, 3);
          },
        );
      });
      const targets = [
        [100, 40, 20],
        [180, 140, 140],
        [31, 16, 9],
        [149, 124, 131],
        [63, 31, 19],
      ];
      values.forEach((v, i) =>
        v.forEach((n, j) =>
          assert.ok(Math.abs(n - targets[i][j]) <= 2, JSON.stringify(values)),
        ),
      );
      console.log(
        "WGSL alpha, add, multiply, screen and overlay pixel values verified.",
      );
    }
    await part.getByRole("button", { name: "Stageworks", exact: true }).click();
    await part
      .getByText("Performance tools and notes…", { exact: true })
      .click();
    await desk.locator("#tools textarea").fill("Blackout after chorus");
    await desk.getByRole("button", { name: "Done", exact: true }).click();
    assert.ok(
      await desk.evaluate(() => {
        const restored = normalize(JSON.parse(JSON.stringify(show)));
        return (
          restored.notes === "Blackout after chorus" && validKeys(restored.keys)
        );
      }),
    );
    if (process.env.TEST_GL) {
      const pixel = await desk.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "rgb(10, 20, 30)";
        ctx.fillRect(0, 0, 64, 64);
        const pass = shaderPass();
        pass(ctx, { look: "Invert", amount: 1 }, 0);
        const data = Array.from(ctx.getImageData(30, 30, 1, 1).data);
        for (const look of looks.slice(1))
          pass(ctx, { look, amount: 0.5 }, 100);
        return data;
      });
      assert.deepEqual(pixel, [245, 235, 225, 255]);
      console.log("GLSL effects compiled and invert pixel verified.");
    }
    assert.deepEqual(faults, []);
    // Verify row-by-row remapping across two banks of a 1.0 show.
    assert.ok(
      await desk.evaluate(() => {
        const a = baseLayer(1, 2);
        a.clips = Array(16).fill(null);
        a.clips[15] = { kind: "generator", name: "Orbit" };
        a.active = 15;
        const m = normalize({ version: 1, banks: ["A", "B"], layers: [a] });
        return (
          m.layers[0].active === 17 &&
          m.layers[0].clips.length === 20 &&
          m.layers[0].clips[17].name === "Orbit"
        );
      }),
    );
  } finally {
    await app
      .evaluate(({ dialog }) => (dialog.showMessageBoxSync = () => 1))
      .catch(() => {});
    await app.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
