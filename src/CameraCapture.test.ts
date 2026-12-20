import { describe, expect, it } from "vitest";
import { cameraErrorMessage } from "./CameraCapture";

describe("camera errors", () => {
  it("explains browser permission and device failures", () => {
    expect(
      cameraErrorMessage(new DOMException("Denied", "NotAllowedError")),
    ).toContain("denied");
    expect(
      cameraErrorMessage(new DOMException("Missing", "NotFoundError")),
    ).toContain("No camera");
    expect(
      cameraErrorMessage(new DOMException("Busy", "NotReadableError")),
    ).toContain("already in use");
  });
});
