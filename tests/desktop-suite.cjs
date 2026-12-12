const { _electron } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path");
(async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "stage-suite-"));
  const fixture = path.resolve(__dirname, "fixtures/red-tone.webm");
  const app = await _electron.launch({
    executablePath: process.argv[2],
    args: [
      "--user-data-dir=" + tmp,
      "--use-fake-device-for-media-stream",
      ...(process.platform === "linux"
        ? [
            "--no-sandbox",
            "--ozone-platform=headless",
            ...(process.env.TEST_GL
              ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
              : ["--disable-gpu"]),
          ]
        : []),
    ],
  });
  try {
    const d = await app.firstWindow(),
      errors = [];
    d.on("pageerror", (e) => errors.push(e.message));
    d.setDefaultTimeout(15000);
    await d.locator(".cell").first().waitFor();
    await d.evaluate(() => {
      show.width = 640;
      show.frameRate = 30;
    });
    await d.setViewportSize({ width: 1280, height: 720 });
    const edit = async (name, value) => {
      const x = d.getByRole("spinbutton", { name, exact: true });
      await x.fill(value);
      await x.press("Enter");
    };
    await edit("Master audio % value", "37");
    await edit("Master opacity % value", "0");
    assert.deepEqual(
      await d.evaluate(() => {
        mixer.audio();
        return [show.volume, show.master];
      }),
      [0.37, 0],
    );
    await d.waitForFunction(
      () => Math.abs(mixer.bus.gain.value - 0.37) < 0.005,
    );
    await edit("Master opacity % value", "100");
    await edit("Tempo BPM value", "131.5");
    assert.equal(await d.evaluate(() => show.bpm), 131.5);
    console.log("Independent master gain, opacity and tempo entry passed");
    const library = path.join(tmp, "library");
    await fs.mkdir(library);
    await fs.copyFile(fixture, path.join(library, "red-tone.webm"));
    for (let index = 0; index < 210; index++)
      await fs.copyFile(fixture, path.join(library, "clip" + index + ".webm"));
    await app.evaluate(
      ({ dialog }, folder) =>
        (dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [folder],
        })),
      library,
    );
    await d.getByTitle("Open folder", { exact: true }).click();
    await d.locator(".browserFoot").filter({ hasText: "211 items" }).waitFor();
    assert.equal(await d.locator(".library .asset").count(), 100);
    await d.getByText(/Show more · 111 remaining/).click();
    assert.equal(await d.locator(".library .asset").count(), 200);
    await d.getByRole("textbox", { name: "Search media" }).fill("red-tone");
    const movie = d
      .locator(".library .asset")
      .filter({ hasText: "red-tone.webm" });
    await movie.waitFor();
    if (process.env.SUITE_CAPTURE)
      await d.screenshot({ path: process.env.SUITE_CAPTURE + ".desk.png" });
    await d.getByTitle("Favorite folder").click();
    await d.getByTitle("Thumbnail grid").click();
    await movie.dragTo(d.locator(".cell").nth(9));
    await d.waitForFunction(() => show.layers[3].clips[9]?.kind === "video");
    await d.locator(".cell").nth(9).dragTo(d.locator(".cell").nth(8));
    await d.waitForFunction(() => show.layers[3].active === 8);
    await d.evaluate(() => {
      studio.command("addBank");
      studio.selectBank(0);
    });
    const from = d.locator(".cell").nth(8),
      tab = d.locator(".deckTabs button").nth(1);
    await from.hover();
    await d.mouse.down();
    await tab.hover();
    await tab.hover();
    await d.waitForFunction(() => show.bank === 1);
    await d.locator(".cell").nth(6).hover();
    await d.mouse.up();
    await d.waitForFunction(
      () =>
        show.layers[3].clips[16]?.kind === "video" && !show.layers[3].clips[8],
    );
    console.log(
      "Folder, clip drag, live relocation and cross-deck hover passed",
    );
    assert.ok(
      await d.evaluate(() => {
        studio.addFX(3, 6, "Invert");
        studio.command("copyClip");
        studio.command("pasteLayer");
        studio.command("selectAll");
        studio.command("copySlot");
        studio.selectBank(0);
        studio.command("pasteSlot");
        const c = show.layers[3].clips[6];
        c.chain[0].amount = 0.7;
        return (
          show.layers[3].chain[0].amount === 1 &&
          show.layers[3].clips[16].chain[0].amount === 1
        );
      }),
    );
    await d.evaluate(() => studio.command("fixtureEditor"));
    assert.equal(await d.locator(".pixelGrid span").last().textContent(), "48");
    await d.getByText("Close & save", { exact: true }).click();
    await d.evaluate(() => studio.command("audioPreferences"));
    await d.getByText("Save & connect input", { exact: true }).click();
    await d.waitForFunction(() => mixer.external && mixer.ltc);
    await d
      .locator(".audioSettings")
      .getByText("Disconnect", { exact: true })
      .click();
    await d
      .locator(".audioSettings")
      .getByText("Close", { exact: true })
      .click();
    console.log("Deep effects copy, fixture layout and audio input passed");
    if (process.env.TEST_GL)
      console.log(
        "Compiled mixers",
        await d.evaluate(() => {
          const test = makeMixer();
          for (const name of Object.keys(recipes))
            try {
              test.compile(name);
            } catch (e) {
              throw Error(name + " " + e.message);
            }
          return Object.keys(recipes).length;
        }),
      );
    const pagePromise = app.waitForEvent("window");
    await d.evaluate(() =>
      stage.mediaAction("convert", studio.snapshot().selected?.id),
    );
    const tool = await pagePromise;
    tool.on("pageerror", (e) => errors.push(e.message));
    await tool.locator("#add").waitFor();
    tool.setDefaultTimeout(20000);
    if (!(await tool.locator(".job").count())) {
      await app.evaluate(
        ({ dialog }, source) =>
          (dialog.showOpenDialog = async () => ({
            canceled: false,
            filePaths: [source],
          })),
        fixture,
      );
      await tool.locator("#add").click();
    }
    await app.evaluate(
      ({ dialog }, folder) =>
        (dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [folder],
        })),
      tmp,
    );
    await tool.locator("#folder").click();
    await tool.locator("#preview").click();
    await tool.waitForFunction(
      () => document.querySelector("video").readyState >= 2,
    );
    await tool
      .locator("#status")
      .filter({ hasText: "Playing original" })
      .waitFor();
    await tool.locator("#run").click();
    await tool.locator(".done").waitFor();
    assert.ok((await fs.stat(path.join(tmp, "red-tone-stage.webm"))).size > 0);
    if (process.env.SUITE_CAPTURE)
      await tool.screenshot({ path: process.env.SUITE_CAPTURE });
    assert.deepEqual(errors, []);
    console.log(
      "Converter launch, source preview, real encode and output passed",
    );
  } finally {
    await app.evaluate(({ app }) => app.exit()).catch(() => {});
    await app.close().catch(() => {});
    await fs.rm(tmp, { recursive: true, force: true, maxRetries: 4 });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
