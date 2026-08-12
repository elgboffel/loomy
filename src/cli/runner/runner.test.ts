import { describe, expect, it } from "@effect/vitest";
import { describeInvocation } from "./runner.ts";

describe("describeInvocation", () => {
  it("names the resolved command", () => {
    expect(describeInvocation({ name: "greet", definition: {}, args: [] })).toBe(
      'resolved command "greet"',
    );
  });

  it("appends the description when the command has one", () => {
    expect(
      describeInvocation({
        name: "greet",
        definition: { description: "say hello" },
        args: [],
      }),
    ).toBe('resolved command "greet" — say hello');
  });

  it("lists forwarded arguments", () => {
    expect(describeInvocation({ name: "greet", definition: {}, args: ["world", "--loud"] })).toBe(
      'resolved command "greet" [world --loud]',
    );
  });

  it("combines description and forwarded arguments", () => {
    expect(
      describeInvocation({
        name: "greet",
        definition: { description: "say hello" },
        args: ["world"],
      }),
    ).toBe('resolved command "greet" — say hello [world]');
  });
});
