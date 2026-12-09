import { describe, expect, it } from "vitest";
import { targetProblem } from "./productTargets";

describe("targetProblem", () => {
  it("allows new customers below the target and with no target", () => {
    expect(targetProblem("OAK", 200, 199)).toBeNull();
    expect(targetProblem("OAK", null, 10_000)).toBeNull();
  });
  it("stops new customers once the target is reached", () => {
    expect(targetProblem("OAK", 200, 200)).toMatch(/reached its target of 200/);
    expect(targetProblem("OAK", 200, 250)).toMatch(/already started can still finish/);
  });
});

import { launchGatesAdvisory } from "./launchReadiness";
describe("launchGatesAdvisory", () => {
  it("is off unless explicitly switched on", () => {
    expect(launchGatesAdvisory({})).toBe(false);
    expect(launchGatesAdvisory({ KF_LAUNCH_GATES_ADVISORY: "1" })).toBe(false);
    expect(launchGatesAdvisory({ KF_LAUNCH_GATES_ADVISORY: "true" })).toBe(true);
  });
});
