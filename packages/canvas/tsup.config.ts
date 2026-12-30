import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "jsx-runtime": "src/jsx/jsx-runtime.ts",
    "jsx-dev-runtime": "src/jsx/jsx-dev-runtime.ts",
  },
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
});
