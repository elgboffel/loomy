/**
 * Config authoring helper, deliberately dependency-free.
 *
 * User configs import this module, and a `loomy.config.ts` is imported at runtime
 * from wherever the user's project lives — including under the compiled binary, where
 * loomy's own `node_modules` are not resolvable. Only `import type` is allowed here:
 * type imports erase, so this file pulls in nothing at runtime.
 */

import type { LoomyConfig } from "./schema.ts";

/** Typed identity helper so config authors get completion in `loomy.config.ts`. */
export const defineConfig = (config: LoomyConfig): LoomyConfig => config;
