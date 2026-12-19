// Lets `node --test` read .jsx files. esbuild is what Vite itself uses to build the app, so the tests run the same code.
// Loaded with `node --import ./test/register.mjs`; nothing here is part of the website.
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";

registerHooks({
  load(url, context, next) {
    if (!url.startsWith("file:") || !url.endsWith(".jsx")) return next(url, context);
    const file = fileURLToPath(url);
    const { code } = transformSync(readFileSync(file, "utf8"), { loader: "jsx", jsx: "automatic", format: "esm", sourcefile: file, sourcemap: "inline" });
    return { format: "module", source: code, shortCircuit: true };
  },
});
