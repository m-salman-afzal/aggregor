/* oxlint-disable no-console */
import {builtinModules} from "node:module";

import {defineConfig} from "vite";

import type {Plugin} from "vite";

const problemMatcherPlugin: Plugin = {
  buildEnd(error) {
    if (error) {
      console.error(`✘ [ERROR] ${error.message}`);
      console.log("[watch] build finished");
    }
  },
  buildStart() {
    console.log("[watch] build started");
  },
  name: "problem-matcher",
  writeBundle() {
    console.log("[watch] build finished");
  }
};

const externalNode = /^node:/u;

export default defineConfig((configEnvironment) => {
  const production = configEnvironment.mode === "production";

  return {
    build: {
      emptyOutDir: true,
      lib: {entry: "src/extension.ts", fileName: () => "extension.js", formats: ["es"]},
      minify: production,
      outDir: "dist",
      rolldownOptions: {
        external: ["vscode", externalNode, ...builtinModules],
        // undici is CommonJS and requires Node's built-ins, which an ES module bundle has no require for.
        output: {
          banner:
            'import {createRequire as createBundleRequire} from "node:module"; const require = createBundleRequire(import.meta.url);'
        }
      },
      sourcemap: !production,
      target: "node24"
    },
    plugins: [problemMatcherPlugin]
  };
});
