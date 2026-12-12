const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path");
const { convert, run, probe, options } = require("../studio/conversion.cjs");
const { compare, matchAsset, expectedHash } = require("../studio/update.cjs");
const source = path.resolve(__dirname, "fixtures/red-tone.webm");
const base = { width: 0, height: 0, start: 0, end: 0, fps: 0, still: 2 };
test("Semver, OS asset selection and checksums", () => {
  assert.ok(compare("stageworks-v1.11.0", "1.9.10") > 0);
  assert.ok(compare("v1.4.0-rc.1", "1.4.0") < 0);
  assert.ok(compare("v1.4.0-beta.10", "v1.4.0-beta.9") > 0);
  assert.equal(compare("v1.3.0", "1.3.0"), 0);
  const files = [
    "Stageworks-Source.zip",
    "Stageworks-macOS-arm64.zip",
    "Stageworks-Setup-x64.exe",
    "Stageworks-Linux-x64.tar.gz",
  ].map((name) => ({ name }));
  assert.equal(matchAsset(files, "win32", "x64"), files[2]);
  assert.equal(matchAsset(files, "linux", "x64"), files[3]);
  assert.equal(matchAsset(files, "darwin", "arm64"), files[1]);
  assert.equal(matchAsset(files, "darwin", "x64"), undefined);
  assert.equal(
    expectedHash("a".repeat(64) + "  installer.exe", "installer.exe"),
    "a".repeat(64),
  );
  assert.throws(() =>
    expectedHash("a".repeat(64) + "  source.zip", "installer.exe"),
  );
});
test("Reject invalid conversion requests", () => {
  for (const bad of [
    { format: "copy", width: 1, height: 1 },
    { format: "unknown" },
    { format: "dxv", alpha: true },
    { format: "stage", end: 1, start: 2 },
    { format: "jpeg", fps: Infinity },
  ])
    assert.throws(() => options({ ...base, ...bad }));
});
test("Encode, probe and verify real footage", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "stage tests "));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const hash = (file) =>
    run("ffmpeg", [
      "-v",
      "error",
      "-i",
      file,
      "-map",
      "0:v:0",
      "-f",
      "hash",
      "-",
    ]);
  const original = await hash(source);
  for (const [format, codec] of Object.entries({
    stage: "vp9",
    lossless: "ffv1",
    copy: "vp8",
    prores: "prores",
    jpeg: "mjpeg",
    mp4: "h264",
    dxv: "dxv",
  })) {
    const file = await convert([source], dir, { ...base, format });
    const meta = await probe(file);
    assert.equal(meta.video, codec);
    assert.ok(meta.audio);
    if (["stage", "lossless", "copy"].includes(format))
      assert.equal(await hash(file), original);
    if (format === "dxv")
      assert.equal(
        (await probe(await convert([file], dir, { ...base, format: "stage" })))
          .video,
        "vp9",
      );
  }
  const out = await convert([source], dir, {
    ...base,
    format: "stage",
    width: 128,
    height: 72,
    mute: true,
    start: 0.2,
    end: 0.8,
  });
  const info = await probe(out);
  assert.equal(info.audio, undefined);
  assert.equal(info.width, 128);
  assert.ok(Math.abs(info.duration - 0.6) < 0.1);
  assert.ok(out.endsWith("-1.webm"));
  const images = ["Rose current.png", "Ion field.png"].map((s) =>
    path.resolve(__dirname, "../studio/samples", s),
  );
  const seq = await convert(images, dir, {
    ...base,
    format: "prores",
    alpha: true,
    fps: 2,
  });
  const data = await probe(seq);
  assert.equal(data.duration, 1);
  assert.ok(data.pixel.startsWith("yuva"));
  const still = await convert([images[0]], dir, {
    ...base,
    format: "lossless",
    still: 1,
    fps: 4,
  });
  assert.equal((await probe(still)).duration, 1);
  await assert.rejects(
    convert([source], dir, { ...base, format: "stage" }, AbortSignal.abort()),
  );
  assert.ok(!(await fs.readdir(dir)).some((f) => f.startsWith(".")));
});
