import { describe, expect, it } from "vitest";
import { DEFAULT_PAGE, MAX_PAGE, pageLimit } from "./recordedSales";

describe("pageLimit", () => {
  it("defaults, clamps and truncates the page size", () => {
    expect(pageLimit()).toBe(DEFAULT_PAGE);
    expect(pageLimit(0)).toBe(1);
    expect(pageLimit(10_000)).toBe(MAX_PAGE);
    expect(pageLimit(25.7)).toBe(25);
  });
});
