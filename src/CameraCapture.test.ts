import { describe, expect, it } from "vitest";
import {
  cameraErrorMessage,
  cameraPreviewAspectRatio,
  createCameraConstraints,
} from "./CameraCapture";

describe("camera selection", () => {
  it("starts with the selfie camera and can switch to the rear camera", () => {
    expect(createCameraConstraints().video).toMatchObject({
      facingMode: { ideal: "user" },
    });
    expect(createCameraConstraints("environment").video).toMatchObject({
      facingMode: { ideal: "environment" },
    });
  });
});

describe("camera preview", () => {
  it("uses the live stream dimensions so portrait photos are fully visible", () => {
    expect(cameraPreviewAspectRatio(1080, 1920)).toBe("1080 / 1920");
    expect(cameraPreviewAspectRatio(0, 0)).toBe("4 / 3");
  });
});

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
