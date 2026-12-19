import { describe, expect, it } from "vitest";
import { isIosDevice, needsBluefy } from "./browserSupport";

describe("iOS browser detection", () => {
  it("detects iPhone browsers without Web Bluetooth", () => {
    const identity = {
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      platform: "iPhone",
      maxTouchPoints: 5,
    };

    expect(isIosDevice(identity)).toBe(true);
    expect(needsBluefy(identity, false)).toBe(true);
  });

  it("detects iPads using desktop-style user agents", () => {
    expect(
      isIosDevice({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
        platform: "MacIntel",
        maxTouchPoints: 5,
      }),
    ).toBe(true);
  });

  it("does not prompt inside a browser that already provides Web Bluetooth", () => {
    expect(
      needsBluefy(
        {
          userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
          platform: "iPhone",
          maxTouchPoints: 5,
        },
        true,
      ),
    ).toBe(false);
  });
});
