import { useCallback, useEffect, useRef, useState } from "react";

export interface CameraCapture {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

interface CameraCaptureProps {
  onCapture: (capture: CameraCapture) => void;
  onClose: () => void;
}

type CameraFacingMode = "user" | "environment";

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

export default function CameraCaptureModal({
  onCapture,
  onClose,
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

  return (
    <div className="modal-backdrop">
      <section
        className="camera-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="camera-capture-title"
      >
        <div className="modal-heading">
          <div>
            <p className="section-label">Browser camera</p>
            <h2 id="camera-capture-title">Take a photo</h2>
          </div>
          <button className="button quiet" onClick={closeCamera}>
            Close
          </button>
        </div>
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
              Starting camera...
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
        <div className="modal-actions camera-actions">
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
            {isCapturing ? "Capturing..." : "Use photo"}
          </button>
        </div>
      </section>
    </div>
  );
}
