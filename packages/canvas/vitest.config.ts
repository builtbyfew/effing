import { defineConfig } from "vitest/config";

export default defineConfig({
  // Not those of what `native/compile.mts` fetches.
  test: { include: ["{chrome-suite,src}/**/*.test.{ts,tsx}"] },
});
