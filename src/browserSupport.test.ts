import { describe, expect, it } from "vitest";
import {
  getViewportOrientation,
  isIosDevice,
  isIpadDevice,
  needsBluefy,
} from "./browserSupport";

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
    const identity = {
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
      platform: "MacIntel",
      maxTouchPoints: 5,
    };

    expect(isIpadDevice(identity)).toBe(true);
    expect(isIosDevice(identity)).toBe(true);
  });

  it("does not classify an iPhone as an iPad", () => {
    expect(
      isIpadDevice({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
        platform: "iPhone",
        maxTouchPoints: 5,
      }),
    ).toBe(false);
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

describe("viewport orientation", () => {
  it("maps the current viewport shape to label orientation", () => {
    expect(getViewportOrientation(1024, 768)).toBe("landscape");
    expect(getViewportOrientation(768, 1024)).toBe("portrait");
    expect(getViewportOrientation(800, 800)).toBe("portrait");
  });
});
