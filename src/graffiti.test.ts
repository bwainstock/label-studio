import { describe, expect, it } from "vitest";
import {
  beginGraffitiGesture,
  extendGraffitiGesture,
  sprayDotsForGesture,
} from "./graffiti";

describe("graffiti gestures", () => {
  it("samples pen points without mutating the gesture", () => {
    const gesture = beginGraffitiGesture({ x: 10, y: 12 }, { tool: "pen", width: 8 });

    expect(extendGraffitiGesture(gesture, { x: 10.2, y: 12.2 })).toBe(gesture);

    const extended = extendGraffitiGesture(gesture, { x: 16, y: 18 });
    expect(extended).not.toBe(gesture);
    expect(extended.points).toEqual([
      { x: 10, y: 12 },
      { x: 16, y: 18 },
    ]);
    expect(gesture.points).toHaveLength(1);
  });

  it("generates deterministic dots for every spray pattern", () => {
    const mist = beginGraffitiGesture(
      { x: 20, y: 30 },
      { tool: "spray", width: 10, pattern: "mist" },
      42,
    );
    if (mist.tool !== "spray") throw new Error("Expected a spray gesture.");

    expect(sprayDotsForGesture(mist)).toEqual(sprayDotsForGesture(mist));
    expect(sprayDotsForGesture(mist)).toHaveLength(6);

    const dense = { ...mist, pattern: "dense" as const };
    const splatter = { ...mist, pattern: "splatter" as const };
    expect(sprayDotsForGesture(dense)).toHaveLength(12);
    expect(sprayDotsForGesture(splatter)).toHaveLength(6);
  });
});
