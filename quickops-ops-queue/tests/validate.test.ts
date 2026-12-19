import { describe, expect, it } from "vitest";
import { validateNewRequest } from "../lib/validate";

const good = { title: "Fix login bug", priority: 1, skill: "api", effortPoints: 3 };

describe("validateNewRequest", () => {
  it("accepts a valid body", () => {
    expect(validateNewRequest(good).ok).toBe(true);
  });
  it("rejects non-object bodies", () => {
    for (const b of [null, "x", 5, [], undefined]) expect(validateNewRequest(b).ok).toBe(false);
  });
  it("rejects bad title length", () => {
    expect(validateNewRequest({ ...good, title: "ab" }).ok).toBe(false);
    expect(validateNewRequest({ ...good, title: "x".repeat(121) }).ok).toBe(false);
    expect(validateNewRequest({ ...good, title: "  ab  " }).ok).toBe(false);
  });
  it("rejects bad priority, skill and effort", () => {
    expect(validateNewRequest({ ...good, priority: 4 }).ok).toBe(false);
    expect(validateNewRequest({ ...good, priority: "1" }).ok).toBe(false);
    expect(validateNewRequest({ ...good, skill: "ops" }).ok).toBe(false);
    expect(validateNewRequest({ ...good, effortPoints: 0 }).ok).toBe(false);
    expect(validateNewRequest({ ...good, effortPoints: 6 }).ok).toBe(false);
    expect(validateNewRequest({ ...good, effortPoints: 2.5 }).ok).toBe(false);
  });
});
