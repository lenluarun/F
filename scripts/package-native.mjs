import { packager } from "@electron/packager";
import { copyFileSync, mkdirSync, cpSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { version } = require("../studio/package.json");
const platform = process.platform,
  arch = process.arch;
if (!["darwin", "linux"].includes(platform))
  throw Error("Use build.ps1 on Windows.");
const [dir] = await packager({
  dir: "studio",
  name: "Stageworks",
  appBundleId: "com.lenlugroups.stageworks",
  appVersion: version,
  extendInfo: {
    NSCameraUsageDescription: "Use a selected camera as a live video source.",
    NSMicrophoneUsageDescription: "Analyze sound for audio-reactive effects.",
  },
  platform,
  arch,
  electronVersion: "45.7.0",
  out: "build/native",
  overwrite: true,
  prune: false,
  asar: false,
});
mkdirSync("dist", { recursive: true });
if (platform === "darwin") {
  const bundle = join(dir, "Stageworks.app");
  cpSync("docs", join(bundle, "Contents/Resources/docs"), { recursive: true });
  copyFileSync("README.md", join(bundle, "Contents/Resources/README.md"));
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", bundle], {
    stdio: "inherit",
  });
  execFileSync("hdiutil", [
    "create",
    "-format",
    "UDZO",
    "-srcfolder",
    bundle,
    "-volname",
    "Stageworks",
    "dist/Lenlu-Stageworks-" + version + "-macOS-" + arch + ".dmg",
  ]);
  execFileSync("ditto", [
    "-c",
    "-k",
    "--keepParent",
    bundle,
    "dist/Lenlu-Stageworks-" + version + "-macOS-" + arch + ".zip",
  ]);
} else {
  cpSync("docs", join(dir, "docs"), { recursive: true });
  copyFileSync("README.md", join(dir, "README.md"));
  execFileSync("tar", [
    "-czf",
    "dist/Lenlu-Stageworks-" + version + "-Linux-" + arch + ".tar.gz",
    "-C",
    dir,
    ".",
  ]);
}
