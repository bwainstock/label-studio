import { useCallback, useEffect, useRef, useState } from "react";

export interface CameraCapture {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

export interface CameraCaptureProps {
  onCapture: (capture: CameraCapture) => void;
  onClose: () => void;
  presentation?: "modal" | "photo-booth";
}

type CameraFacingMode = "user" | "environment";

export function nextPhotoBoothCountdown(
  current: number,
): number | null {
  return current > 1 ? current - 1 : null;
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6 6 18 18M18 6 6 18" />
    </svg>
  );
}

function SwitchCameraIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M20 7v5h-5" />
      <path d="M4 17v-5h5" />
      <path d="M18.5 10A7 7 0 0 0 6.1 7.1L4 9" />
      <path d="M5.5 14A7 7 0 0 0 17.9 16.9L20 15" />
    </svg>
  );
}

export function cameraPreviewAspectRatio(
  videoWidth: number,
  videoHeight: number,
): string {
  return videoWidth > 0 && videoHeight > 0
    ? `${videoWidth} / ${videoHeight}`
    : "4 / 3";
}

export function createCameraConstraints(
  facingMode: CameraFacingMode = "user",
): MediaStreamConstraints {
  return {
    audio: false,
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  };
}

export function cameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return "Camera access was denied. Allow camera access in the browser and try again.";
    }
    if (error.name === "NotFoundError") {
      return "No camera was found on this device.";
    }
    if (error.name === "NotReadableError") {
      return "The camera is already in use by another app.";
    }
  }
  return error instanceof Error ? error.message : "The camera could not be opened.";
}

export function CameraCaptureView({
  onCapture,
  onClose,
  presentation = "modal",
}: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeRef = useRef(true);
  const [facingMode, setFacingMode] = useState<CameraFacingMode>("user");
  const [previewAspectRatio, setPreviewAspectRatio] = useState(() =>
    cameraPreviewAspectRatio(0, 0),
  );
  const [isReady, setIsReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    let active = true;

    async function startCamera() {
      setIsReady(false);
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser does not support in-browser camera capture.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia(
          createCameraConstraints(facingMode),
        );
        if (!active) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) {
          stopCamera();
          setError("The camera preview could not be created.");
          return;
        }
        video.srcObject = stream;
        await video.play();
      } catch (cameraError) {
        if (!active) return;
        stopCamera();
        setError(cameraErrorMessage(cameraError));
      }
    }

    void startCamera();
    return () => {
      active = false;
      stopCamera();
    };
  }, [facingMode, stopCamera]);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (countdown === null) return;
    const timer = window.setTimeout(() => {
      const nextCountdown = nextPhotoBoothCountdown(countdown);
      setCountdown(nextCountdown);
      if (nextCountdown === null) capturePhoto();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        stopCamera();
        onClose();
      }
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, stopCamera]);

  function closeCamera() {
    stopCamera();
    onClose();
  }

  function switchCamera() {
    setFacingMode((current) =>
      current === "user" ? "environment" : "user",
    );
  }

  function startPhotoBoothCountdown() {
    setCountdown(3);
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setError("Wait for the camera preview before taking a photo.");
      return;
    }

    setIsCapturing(true);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setIsCapturing(false);
      setError("The camera frame could not be captured.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!activeRef.current) return;
        setIsCapturing(false);
        if (!blob) {
          setError("The camera frame could not be encoded.");
          return;
        }
        const capture = {
          src: URL.createObjectURL(blob),
          naturalWidth: canvas.width,
          naturalHeight: canvas.height,
        };
        stopCamera();
        onCapture(capture);
      },
      "image/jpeg",
      0.92,
    );
  }

  if (presentation === "photo-booth") {
    return (
      <>
        <div className="photo-booth-camera-stage">
          <div
            className="photo-booth-camera-preview"
            style={{ aspectRatio: previewAspectRatio }}
          >
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              onLoadedMetadata={(event) => {
                setPreviewAspectRatio(
                  cameraPreviewAspectRatio(
                    event.currentTarget.videoWidth,
                    event.currentTarget.videoHeight,
                  ),
                );
                setIsReady(true);
              }}
            />
            <span className="photo-booth-face-guide" aria-hidden="true" />
            <span className="photo-booth-look-here" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="8" />
                <circle cx="9" cy="10" r="1" />
                <circle cx="15" cy="10" r="1" />
                <path d="M8 15c2 2 6 2 8 0" />
              </svg>
            </span>
            {!isReady && !error ? (
              <span className="camera-status" aria-live="polite">
                Starting camera…
              </span>
            ) : null}
          </div>
          {countdown !== null ? (
            <div
              className="photo-booth-countdown"
              role="status"
              aria-live="assertive"
              aria-atomic="true"
            >
              <span key={countdown}>{countdown}</span>
            </div>
          ) : null}
          {error ? (
            <div className="photo-booth-camera-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={switchCamera}>
                Switch camera
              </button>
            </div>
          ) : null}
          <div
            className="photo-booth-camera-controls"
            role="group"
            aria-label="Camera controls"
          >
            <span />
            <button
              type="button"
              className="photo-booth-shutter"
              aria-label={
                countdown !== null
                  ? `Taking photo in ${countdown}`
                  : isCapturing
                    ? "Capturing photo"
                    : "Take photo"
              }
              onClick={startPhotoBoothCountdown}
              disabled={
                !isReady ||
                isCapturing ||
                countdown !== null ||
                Boolean(error)
              }
            >
              <span />
            </button>
            <button
              type="button"
              className="photo-booth-round-control"
              aria-label="Switch camera"
              onClick={switchCamera}
              disabled={
                isCapturing ||
                countdown !== null ||
                (!isReady && !error)
              }
            >
              <SwitchCameraIcon />
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="modal-backdrop">
      <section
        className="camera-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Take a photo"
      >
        <div className="modal-heading camera-desktop-heading">
          <div>
            <p className="section-label">Browser camera</p>
            <h2>Take a photo</h2>
          </div>
          <button className="button quiet" onClick={closeCamera}>
            Close
          </button>
        </div>
        <button
          type="button"
          className="camera-icon-control camera-close-control"
          aria-label="Close camera"
          onClick={closeCamera}
          autoFocus
        >
          <CloseIcon />
        </button>
        <div
          className="camera-preview"
          style={{ aspectRatio: previewAspectRatio }}
        >
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            onLoadedMetadata={(event) => {
              setPreviewAspectRatio(
                cameraPreviewAspectRatio(
                  event.currentTarget.videoWidth,
                  event.currentTarget.videoHeight,
                ),
              );
              setIsReady(true);
            }}
          />
          {!isReady && !error ? (
            <span className="camera-status" aria-live="polite">
              Starting camera…
            </span>
          ) : null}
        </div>
        {error ? (
          <p className="camera-error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="camera-help">
          The photo stays in this browser and is added directly to the label.
        </p>
        <div className="modal-actions camera-actions camera-desktop-actions">
          <button className="button quiet" onClick={closeCamera}>
            Cancel
          </button>
          <button
            className="button quiet"
            onClick={switchCamera}
            disabled={isCapturing || (!isReady && !error)}
          >
            Switch camera
          </button>
          <button
            className="button primary"
            onClick={capturePhoto}
            disabled={!isReady || isCapturing || Boolean(error)}
          >
            {isCapturing ? "Capturing…" : "Use photo"}
          </button>
        </div>
        <div
          className="camera-mobile-actions"
          role="group"
          aria-label="Camera controls"
        >
          <button
            type="button"
            className="camera-shutter-control"
            aria-label={isCapturing ? "Capturing photo" : "Take photo"}
            onClick={capturePhoto}
            disabled={!isReady || isCapturing || Boolean(error)}
          >
            <span className="camera-shutter-inner" />
          </button>
          <button
            type="button"
            className="camera-icon-control camera-switch-control"
            aria-label="Switch camera"
            onClick={switchCamera}
            disabled={isCapturing || (!isReady && !error)}
          >
            <SwitchCameraIcon />
          </button>
        </div>
      </section>
    </div>
  );
}

export default function CameraCaptureModal(props: CameraCaptureProps) {
  return <CameraCaptureView {...props} />;
}
