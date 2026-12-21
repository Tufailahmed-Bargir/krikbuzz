// typescript-eslint still depends on the legacy compiler API. Scope it to ESLint.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(
      specifier === "typescript" ? "@typescript/typescript6" : specifier,
      context,
    );
  },
});
