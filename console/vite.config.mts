import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
export default defineConfig({
  plugins: [tailwindcss()],
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    target: "es2022",
    outDir: "studio/desk",
    emptyOutDir: true,
    lib: {
      entry: resolve("console/src/main.tsx"),
      name: "StageworksDesk",
      formats: ["iife"],
      fileName: () => "console.js",
    },
  },
});
