import { describe, it, expect } from "vitest";
import { getFirstValueAction } from "@/lib/first-value-flow";

describe("getFirstValueAction", () => {
  it("routes first-time students to the focus session for their first win", () => {
    const action = getFirstValueAction({
      hasFocusSessions: false,
      hasStudyLogs: false,
      hasTasks: false,
    });

    expect(action.route).toBe("/focus");
    expect(action.headline.toLowerCase()).toContain("focus");
    expect(action.cta.toLowerCase()).toContain("focus");
  });

  it("moves established students toward planning once they have momentum", () => {
    const action = getFirstValueAction({
      hasFocusSessions: true,
      hasStudyLogs: true,
      hasTasks: true,
    });

    expect(action.route).toBe("/planner");
    expect(action.headline.toLowerCase()).toContain("plan");
  });
});
