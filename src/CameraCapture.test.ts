import { describe, expect, it } from "vitest";
import {
  cameraErrorMessage,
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
