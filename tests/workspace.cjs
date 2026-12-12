const { _electron, chromium } = require("playwright-core"),
  fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
(async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "stage-workspace-"));
  const app = await _electron.launch({
    executablePath: process.argv[2],
    args: [
      "--user-data-dir=" + tmp,
      "--no-sandbox",
      ...(process.env.TEST_GL
        ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
        : ["--disable-gpu"]),
      "--ozone-platform=headless",
    ],
  });
  let browser;
  try {
    const d = await app.firstWindow();
    d.setDefaultTimeout(30000);
    const errors = [];
    d.on("pageerror", (e) => {
      console.error(String(e));
      errors.push(String(e));
    });
    const r = d.locator("#studio-root"),
      b = (name) => d.getByRole("button", { name, exact: true });
    await r.locator(".cell").last().waitFor();
    await d.evaluate(() => {
      show.width = 640;
      show.frameRate = 30;
    });
    await r.locator(".cell").first().click({ button: "right" });
    await r.locator(".context").getByText("Copy", { exact: true }).click();
    await r.locator(".cell").nth(9).click({ button: "right" });
    await r.locator(".context").getByText("Paste", { exact: true }).click();
    await d.waitForFunction(
      () => show.layers[3].clips[9] && show.layers[3].active !== 9,
    );
    await d.keyboard.press("Control+z");
    await d.waitForFunction(() => !show.layers[3].clips[9]);
    await d.keyboard.press("Control+y");
    await d.waitForFunction(() => show.layers[3].clips[9]);
    console.log("Context copy/paste and history passed");
    await b("Help").click();
    await b("User manual…").click();
    await d
      .frameLocator("iframe")
      .getByText("Stageworks 1.2 operator manual", { exact: true })
      .last()
      .waitFor();
    await b("Done").click();
    await b("Workspace").click();
    await d.getByLabel("Monitor view").selectOption("Preview");
    await d.getByLabel("Layout name").fill("Preview only");
    await b("Save layout").click();
    await b("Reset to default").click();
    await b("Load layout").click();
    await b("Done").click();
    assert.equal(await r.locator(".monitors canvas:visible").count(), 1);
    const grip = r.locator(".grip.vert").first(),
      box = await grip.boundingBox();
    await d.mouse.move(box.x + 3, box.y + 25);
    await d.mouse.down();
    await d.mouse.move(box.x + 53, box.y + 25);
    await d.mouse.up();
    assert.ok((await grip.boundingBox()).x > box.x + 25);
    await b("GPU").click();
    console.log(await d.locator(".prefs p").first().textContent());
    await b("Allow & apply").click();
    await b("Done").click();
    await b("Remote").click();
    await d.getByLabel("Password").fill("Control-password-test");
    await b("Start remote").click();
    const url = await d.getByLabel("Address").inputValue();
    assert.ok(url.startsWith("https://127.0.0.1"));
    assert.ok(await d.locator(".prefs img").evaluate((x) => x.naturalWidth));
    await b("Done").click();
    browser = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
    const phone = await browser.newPage({
      ignoreHTTPSErrors: true,
      viewport: { width: 390, height: 780 },
    });
    phone.setDefaultTimeout(9000);
    phone.on("pageerror", (e) => errors.push(String(e)));
    await phone.goto(url);
    await phone.locator("input[type=password]").fill("Control-password-test");
    await phone.locator("form button").click();
    await phone.locator("#black").click();
    await d.waitForFunction(() => black);
    await phone.reload();
    await phone.locator("#restore").click();
    await d.waitForFunction(() => !black);
    await phone.locator("#columns button").nth(2).click();
    await d.waitForFunction(() => show.layers[0].active === 2);
    console.log(
      "Remote sign-in, persistent browser cookie, blackout, restore and column passed",
    );
    await d.evaluate(() => studio.command("output"));
    await d.waitForFunction(
      () => out?.document.querySelector("video")?.readyState >= 2,
    );
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => w.webContents.getURL().endsWith("index.html"))
        .minimize(),
    );
    const sample = () =>
      d.evaluate(() => [
        mixer.frames,
        out.document.querySelector("video").currentTime,
      ]);
    const a = await sample();
    await new Promise((r) => setTimeout(r, 1800));
    const z = await sample();
    console.log("Minimized mixer and projector", a, z);
    assert.ok(z[0] > a[0] && z[1] > a[1]);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await app.evaluate(({ app }) => app.exit());
    await app.close().catch(() => {});
    await fs.rm(tmp, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
