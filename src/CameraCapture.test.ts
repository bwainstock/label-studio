import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CameraCaptureModal, {
  CameraCaptureView,
  cameraErrorMessage,
  cameraPreviewAspectRatio,
  createCameraConstraints,
  nextPhotoBoothCountdown,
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

  it("provides accessible icon controls for the mobile camera", () => {
    const markup = renderToStaticMarkup(
      createElement(CameraCaptureModal, {
        onCapture: () => undefined,
        onClose: () => undefined,
      }),
    );

    expect(markup).toContain('class="camera-shutter-control"');
    expect(markup).toContain('aria-label="Close camera"');
    expect(markup).toContain('aria-label="Switch camera"');
    expect(markup).toContain('aria-label="Take photo"');
  });

  it("provides the same capture controls in photo booth mode", () => {
    const markup = renderToStaticMarkup(
      createElement(CameraCaptureView, {
        presentation: "photo-booth",
        onCapture: () => undefined,
        onClose: () => undefined,
      }),
    );

    expect(markup).toContain('class="photo-booth-shutter"');
    expect(markup).toContain('class="photo-booth-camera-controls"');
    expect(markup).not.toContain('class="photo-booth-camera-actions"');
    expect(markup).toContain('aria-label="Switch camera"');
    expect(markup).toContain('aria-label="Take photo"');
  });

  it("counts down for three seconds before capture", () => {
    expect(nextPhotoBoothCountdown(3)).toBe(2);
    expect(nextPhotoBoothCountdown(2)).toBe(1);
    expect(nextPhotoBoothCountdown(1)).toBeNull();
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
