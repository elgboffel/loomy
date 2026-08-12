import { defineConfig } from "../../src/config/define.ts";

export default defineConfig({
  commands: {
    greet: { description: "say hello", run: "echo hello" },
    build: { description: "build the thing" },
  },
});
