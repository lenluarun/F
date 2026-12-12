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
