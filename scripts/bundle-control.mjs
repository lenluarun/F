import { build } from "esbuild";
import { copyFileSync } from "node:fs";
await build({
  entryPoints: ["node_modules/ws/index.js"],
  bundle: true,
  platform: "node",
  outfile: "studio/desk/ws.cjs",
  define: {
    "process.env.WS_NO_BUFFER_UTIL": "true",
    "process.env.WS_NO_UTF_8_VALIDATE": "true",
  },
});
copyFileSync("node_modules/ws/LICENSE", "studio/desk/ws-LICENSE.txt");
for (const name of ["node-forge", "qrcode-generator"]) {
  await build({
    stdin: {
      contents: 'module.exports=require("' + name + '")',
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: "node",
    outfile: "studio/desk/" + name + ".cjs",
  });
  copyFileSync(
    "node_modules/" +
      name +
      (name === "node-forge" ? "/LICENSE" : "/README.md"),
    "studio/desk/" + name + "-notice.txt",
  );
}
