import { describe, expect, it } from "vitest";
import { milestoneLabel, milestoneProblems, milestoneRecordProblem } from "../../contracts/milestones";

const oak = [
  { name: "Shop signs up", triggerEvent: "signup", flatAmountKobo: 100_000, proofHint: "Screenshot of the new shop" },
  { name: "Shop's first 2 orders", triggerEvent: "first_transaction", flatAmountKobo: 200_000 },
];

describe("milestoneProblems", () => {
  it("accepts a valid two-step product", () => expect(milestoneProblems(oak)).toEqual([]));
  it("needs at least two steps and at most four", () => {
    expect(milestoneProblems(oak.slice(0, 1)).length).toBeGreaterThan(0);
    expect(milestoneProblems([...oak, ...oak, oak[0]]).length).toBeGreaterThan(0);
  });
  it("rejects repeated triggers, unknown triggers, short names and tiny amounts", () => {
    expect(milestoneProblems([oak[0], { ...oak[1], triggerEvent: "signup" }]).length).toBeGreaterThan(0);
    expect(milestoneProblems([oak[0], { ...oak[1], triggerEvent: "sale" }]).length).toBeGreaterThan(0);
    expect(milestoneProblems([oak[0], { ...oak[1], name: "ab" }]).length).toBeGreaterThan(0);
    expect(milestoneProblems([oak[0], { ...oak[1], flatAmountKobo: 50 }]).length).toBeGreaterThan(0);
  });
});

describe("milestoneRecordProblem", () => {
  it("lets step 1 be recorded for a new customer", () => expect(milestoneRecordProblem(1, 2, [])).toBeNull());
  it("refuses a step outside the product", () => {
    expect(milestoneRecordProblem(0, 2, [])).toMatch(/Choose/);
    expect(milestoneRecordProblem(3, 2, [])).toMatch(/Choose/);
  });
  it("refuses step 2 until step 1 is verified", () => {
    expect(milestoneRecordProblem(2, 2, [])).toMatch(/Step 1 .* verified first/);
    expect(milestoneRecordProblem(2, 2, [{ step: 1, state: "waiting" }])).toMatch(/verified first/);
    expect(milestoneRecordProblem(2, 2, [{ step: 1, state: "rejected" }])).toMatch(/verified first/);
    expect(milestoneRecordProblem(2, 2, [{ step: 1, state: "verified" }])).toBeNull();
  });
  it("refuses recording a step twice, but allows retrying a rejected one", () => {
    expect(milestoneRecordProblem(1, 2, [{ step: 1, state: "waiting" }])).toMatch(/already waiting/);
    expect(milestoneRecordProblem(1, 2, [{ step: 1, state: "verified" }])).toMatch(/already verified/);
    expect(milestoneRecordProblem(1, 2, [{ step: 1, state: "rejected" }])).toBeNull();
  });
});

describe("milestoneLabel", () => {
  it("formats the step", () => {
    expect(milestoneLabel(2, 2, "Shop's first 2 orders")).toBe("Step 2 of 2: Shop's first 2 orders");
    expect(milestoneLabel(null, 2, "x")).toBe("");
  });
});
