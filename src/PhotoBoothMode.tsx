import { useState, type ReactNode, type RefObject } from "react";
import { CameraCaptureView, type CameraCapture } from "./CameraCapture";
import type { EditorDocument } from "./editorModel";
import LabelCanvas, { type LabelCanvasHandle } from "./LabelCanvas";
import {
  LABEL_PRESETS,
  type Orientation,
} from "./labelPresets";
import type { OfflineCacheState } from "./offlineCache";
import {
  PHOTO_BOOTH_FRAME_ASSETS,
  PHOTO_BOOTH_STICKER_ASSETS,
  type PhotoBoothStep,
} from "./photoBooth";
import type { PrintWorkflowState } from "./printWorkflow";
import {
  stickerPackAssetSource,
  stickerPackStickerId,
  type StickerPackAsset,
} from "./stickerPackCatalog";

interface ModeChooserProps {
  onChooseEditor: () => void;
  onChoosePhotoBooth: () => void;
  offlineLabel: string;
  offlinePhase: OfflineCacheState["phase"];
}

interface PhotoBoothProps {
  step: PhotoBoothStep;
  document: EditorDocument;
  widthMm: number;
  heightMm: number;
  canvasRef: RefObject<LabelCanvasHandle | null>;
  selection: string | null;
  selectedFrameId: string | null;
  selectedDecoration: boolean;
  thermalPreview: {
    url: string;
    width: number;
    height: number;
  } | null;
  printState: PrintWorkflowState;
  printerName: string | null;
  copies: number;
  presetId: string;
  orientation: Orientation;
  followsDeviceOrientation: boolean;
  offlineLabel: string;
  offlinePhase: OfflineCacheState["phase"];
  onDocumentChange: (document: EditorDocument) => void;
  onSelectionChange: (selection: string | null) => void;
  onCapture: (capture: CameraCapture) => void;
  onExit: () => void;
  onStepChange: (step: PhotoBoothStep) => void;
  onChooseFrame: (stickerId: string | null) => void;
  onAddSticker: (asset: StickerPackAsset) => void;
  onDeleteSelected: () => void;
  onPreparePrint: () => void;
  onConnect: () => void;
  onPrint: () => Promise<boolean>;
  onCopiesChange: (copies: number) => void;
  onPresetChange: (presetId: string) => void;
  onOrientationChange: (orientation: Orientation) => void;
  onStartOver: () => void;
}

function ArrowIcon({ direction = "right" }: { direction?: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {direction === "right" ? (
        <path d="m8 5 7 7-7 7" />
      ) : (
        <>
          <path d="m10 6-6 6 6 6" />
          <path d="M5 12h14" />
        </>
      )}
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h4l1.5-2h5L16 7h4v12H4Z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

function FrameIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 4h16v16H4Z" />
      <path d="M8 4v4H4M16 4v4h4M8 20v-4H4M16 20v-4h4" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7Z" />
      <path d="m18 16 .8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8Z" />
    </svg>
  );
}

function PrinterIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 9V3h12v6" />
      <path d="M6 17H4V9h16v8h-2" />
      <path d="M7 14h10v7H7Z" />
      <path d="M17 11h.01" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" />
    </svg>
  );
}

function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M18 10a7 7 0 0 0-12-3L4 9M6 14a7 7 0 0 0 12 3l2-2" />
    </svg>
  );
}

const STEPS: Array<{ id: PhotoBoothStep; icon: () => ReactNode }> = [
  { id: "camera", icon: CameraIcon },
  { id: "frame", icon: FrameIcon },
  { id: "stickers", icon: SparkleIcon },
  { id: "print", icon: PrinterIcon },
];

export function ModeChooser({
  onChooseEditor,
  onChoosePhotoBooth,
  offlineLabel,
  offlinePhase,
}: ModeChooserProps) {
  return (
    <main className="mode-chooser">
      <header className="mode-chooser-heading">
        <h1>What do you want to make?</h1>
        <span className="mode-chooser-brand" aria-hidden="true">
          <span />
        </span>
      </header>
      <div className="mode-chooser-options">
        <button
          type="button"
          className="mode-choice label-mode-choice"
          onClick={onChooseEditor}
        >
          <span className="mode-choice-art">
            <span className="mode-printer-art" aria-hidden="true">
              <span />
            </span>
          </span>
          <span className="mode-choice-copy">
            <span>
              <strong>Label Studio</strong>
              <small>The full editor</small>
            </span>
            <span className="mode-choice-go" aria-hidden="true">
              <ArrowIcon />
            </span>
          </span>
        </button>
        <button
          type="button"
          className="mode-choice photo-mode-choice"
          onClick={onChoosePhotoBooth}
        >
          <span className="mode-choice-art">
            <span className="mode-booth-art" aria-hidden="true" />
          </span>
          <span className="mode-choice-copy">
            <span>
              <strong>Photo Booth</strong>
              <small>Photo, decorate, print</small>
            </span>
            <span className="mode-choice-go" aria-hidden="true">
              <ArrowIcon />
            </span>
          </span>
        </button>
      </div>
      <footer className="mode-chooser-footer">
        <p className="mode-chooser-privacy">Photos stay on this device.</p>
        <span className={`mode-offline-status ${offlinePhase}`} aria-live="polite">
          <span aria-hidden="true" />
          {offlineLabel}
        </span>
      </footer>
    </main>
  );
}

function BoothProgress({ step }: { step: PhotoBoothStep }) {
  const activeIndex = STEPS.findIndex((candidate) => candidate.id === step);
  return (
    <div className="photo-booth-progress" aria-label={`Step ${activeIndex + 1} of 4`}>
      {STEPS.map((candidate, index) => {
        const Icon = candidate.icon;
        return (
          <span className="photo-booth-progress-part" key={candidate.id}>
            {index > 0 ? (
              <span
                className={`photo-booth-progress-line ${
                  index <= activeIndex ? "done" : ""
                }`}
              />
            ) : null}
            <span
              className={`photo-booth-step ${
                index < activeIndex ? "done" : index === activeIndex ? "current" : ""
              }`}
              aria-current={index === activeIndex ? "step" : undefined}
            >
              <Icon />
            </span>
          </span>
        );
      })}
    </div>
  );
}

function Canvas({
  canvasRef,
  document,
  widthMm,
  heightMm,
  selection,
  onDocumentChange,
  onSelectionChange,
}: Pick<
  PhotoBoothProps,
  | "canvasRef"
  | "document"
  | "widthMm"
  | "heightMm"
  | "selection"
  | "onDocumentChange"
  | "onSelectionChange"
>) {
  return (
    <LabelCanvas
      ref={canvasRef}
      widthMm={widthMm}
      heightMm={heightMm}
      document={document}
      onDocumentChange={onDocumentChange}
      selection={selection}
      onSelectionChange={onSelectionChange}
      graffitiBrush={null}
      graffitiLayerId={null}
      onGraffitiGesture={() => undefined}
    />
  );
}

function FrameChoice({
  asset,
  selectedFrameId,
  onChooseFrame,
}: {
  asset: StickerPackAsset;
  selectedFrameId: string | null;
  onChooseFrame: (stickerId: string | null) => void;
}) {
  const stickerId = stickerPackStickerId(asset);
  return (
    <button
      type="button"
      className={`photo-booth-picker-choice ${
        selectedFrameId === stickerId ? "selected" : ""
      }`}
      aria-label={asset.name}
      aria-pressed={selectedFrameId === stickerId}
      onClick={() => onChooseFrame(stickerId)}
    >
      <img
        src={stickerPackAssetSource(asset)}
        alt=""
        width={asset.width}
        height={asset.height}
      />
    </button>
  );
}

interface PhotoBoothPaperControlsProps {
  presetId: string;
  orientation: Orientation;
  followsDeviceOrientation: boolean;
  onPresetChange: (presetId: string) => void;
  onOrientationChange: (orientation: Orientation) => void;
}

export function PhotoBoothPaperControls({
  presetId,
  orientation,
  followsDeviceOrientation,
  onPresetChange,
  onOrientationChange,
}: PhotoBoothPaperControlsProps) {
  return (
    <>
      <label className="photo-booth-setting-row photo-booth-paper-size">
        <span>Paper</span>
        <select
          name="photo-booth-label-size"
          aria-label="Paper size"
          value={presetId}
          onChange={(event) => onPresetChange(event.target.value)}
        >
          {LABEL_PRESETS.map((preset) => (
            <option value={preset.id} key={preset.id}>
              {preset.name} · {preset.note}
            </option>
          ))}
        </select>
      </label>
      <div className="photo-booth-setting-row photo-booth-orientation-row">
        <span>Orientation</span>
        <span
          className="photo-booth-orientation-toggle"
          role="group"
          aria-label="Label orientation"
        >
          <button
            type="button"
            className={orientation === "portrait" ? "active" : ""}
            aria-pressed={orientation === "portrait"}
            onClick={() => onOrientationChange("portrait")}
          >
            Portrait
          </button>
          <button
            type="button"
            className={orientation === "landscape" ? "active" : ""}
            aria-pressed={orientation === "landscape"}
            onClick={() => onOrientationChange("landscape")}
          >
            Landscape
          </button>
        </span>
      </div>
      {followsDeviceOrientation ? (
        <p className="photo-booth-setting-detail photo-booth-orientation-detail">
          Follows this iPad when it rotates.
        </p>
      ) : null}
    </>
  );
}

export function PhotoBoothPrintProgress({
  progress,
}: {
  progress: number;
}) {
  const normalizedProgress = Math.min(
    100,
    Math.max(0, Math.round(progress)),
  );
  return (
    <span
      className="photo-booth-print-progress"
      role="progressbar"
      aria-label="Sending photo to printer"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={normalizedProgress}
      style={{
        background: `conic-gradient(from -90deg, var(--booth-green) 0 ${normalizedProgress}%, var(--booth-yellow) ${normalizedProgress}% 100%)`,
      }}
    >
      <span className="photo-booth-print-progress-inner">
        <strong>{normalizedProgress}%</strong>
        <small>Sending</small>
      </span>
    </span>
  );
}

export default function PhotoBooth({
  step,
  document,
  widthMm,
  heightMm,
  canvasRef,
  selection,
  selectedFrameId,
  selectedDecoration,
  thermalPreview,
  printState,
  printerName,
  copies,
  presetId,
  orientation,
  followsDeviceOrientation,
  offlineLabel,
  offlinePhase,
  onDocumentChange,
  onSelectionChange,
  onCapture,
  onExit,
  onStepChange,
  onChooseFrame,
  onAddSticker,
  onDeleteSelected,
  onPreparePrint,
  onConnect,
  onPrint,
  onCopiesChange,
  onPresetChange,
  onOrientationChange,
  onStartOver,
}: PhotoBoothProps) {
  const [grownUpOpen, setGrownUpOpen] = useState(false);
  const [complete, setComplete] = useState(false);
  const currentStepIndex = STEPS.findIndex((candidate) => candidate.id === step);
  const isPrinting = printState.kind === "printing";
  const printProgress = isPrinting ? printState.progress : 0;

  function goBack() {
    if (currentStepIndex === 0) {
      onExit();
      return;
    }
    onSelectionChange(null);
    onStepChange(STEPS[currentStepIndex - 1].id);
  }

  async function print() {
    if (printState.action !== "print") {
      setGrownUpOpen(true);
      return;
    }
    if (await onPrint()) setComplete(true);
  }

  function startOver() {
    setComplete(false);
    onStartOver();
  }

  return (
    <main className="photo-booth">
      <header className="photo-booth-header">
        <button
          type="button"
          className="photo-booth-header-control"
          aria-label={step === "camera" ? "Choose another mode" : "Go back"}
          onClick={goBack}
        >
          <ArrowIcon direction="left" />
        </button>
        <BoothProgress step={step} />
        <button
          type="button"
          className="photo-booth-header-control grown-up-control"
          aria-label={`Grown-up settings. ${offlineLabel}`}
          onClick={() => setGrownUpOpen(true)}
        >
          <LockIcon />
          <span
            className={`photo-booth-offline-dot ${offlinePhase}`}
            aria-hidden="true"
          />
        </button>
      </header>

      {step === "camera" ? (
        <CameraCaptureView
          presentation="photo-booth"
          onCapture={onCapture}
          onClose={onExit}
        />
      ) : (
        <>
          <section
            className={`photo-booth-stage ${
              step === "print" ? "photo-booth-print-stage" : ""
            }`}
          >
            <div
              className={`photo-booth-canvas ${
                step === "print" ? "photo-booth-print-source" : ""
              }`}
              aria-hidden={step === "print"}
            >
              <Canvas
                canvasRef={canvasRef}
                document={document}
                widthMm={widthMm}
                heightMm={heightMm}
                selection={step === "print" ? null : selection}
                onDocumentChange={onDocumentChange}
                onSelectionChange={onSelectionChange}
              />
            </div>
            {step === "print" ? (
              <div className="photo-booth-print-layout">
                <div className="photo-booth-thermal-preview">
                  {thermalPreview ? (
                    <img
                      src={thermalPreview.url}
                      alt="Black and white print preview"
                      width={thermalPreview.width}
                      height={thermalPreview.height}
                    />
                  ) : (
                    <span>Preparing preview…</span>
                  )}
                </div>
                <div className="photo-booth-print-actions">
                  <button
                    type="button"
                    className={`photo-booth-print-button ${
                      isPrinting ? "printing" : ""
                    }`}
                    aria-label={
                      isPrinting
                        ? `Printing photo, ${printProgress}% sent`
                        : printState.action === "print"
                        ? "Print photo"
                        : "Open grown-up printer setup"
                    }
                    onClick={() => void print()}
                    disabled={isPrinting}
                  >
                    {isPrinting ? (
                      <PhotoBoothPrintProgress progress={printProgress} />
                    ) : printState.action === "print" ? (
                      <PrinterIcon />
                    ) : (
                      <LockIcon />
                    )}
                  </button>
                  <button
                    type="button"
                    className="photo-booth-restart-button"
                    aria-label="Take another photo"
                    onClick={startOver}
                    disabled={isPrinting}
                  >
                    <RestartIcon />
                  </button>
                </div>
              </div>
            ) : null}
            {step === "stickers" ? (
              <span className="photo-booth-drag-hint">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2v20M2 12h20" />
                  <path d="m9 5 3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" />
                </svg>
                Drag
              </span>
            ) : null}
          </section>

          <footer
            className={`photo-booth-tray photo-booth-${step}-tray`}
          >
            {step === "frame" ? (
              <>
                <div className="photo-booth-picker" aria-label="Choose a frame">
                  <button
                    type="button"
                    className={`photo-booth-picker-choice no-frame-choice ${
                      selectedFrameId === null ? "selected" : ""
                    }`}
                    aria-label="No frame"
                    aria-pressed={selectedFrameId === null}
                    onClick={() => onChooseFrame(null)}
                  />
                  {PHOTO_BOOTH_FRAME_ASSETS.map((asset) => (
                    <FrameChoice
                      key={asset.id}
                      asset={asset}
                      selectedFrameId={selectedFrameId}
                      onChooseFrame={onChooseFrame}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="photo-booth-next"
                  aria-label="Continue to stickers"
                  onClick={() => {
                    onSelectionChange(null);
                    onStepChange("stickers");
                  }}
                >
                  <ArrowIcon />
                </button>
              </>
            ) : null}

            {step === "stickers" ? (
              <>
                <button
                  type="button"
                  className="photo-booth-delete"
                  aria-label="Delete selected sticker"
                  disabled={!selectedDecoration}
                  onClick={onDeleteSelected}
                >
                  <TrashIcon />
                </button>
                <div className="photo-booth-picker" aria-label="Add a sticker">
                  {PHOTO_BOOTH_STICKER_ASSETS.map((asset) => (
                    <button
                      type="button"
                      className="photo-booth-picker-choice sticker-choice"
                      aria-label={asset.name}
                      onClick={() => onAddSticker(asset)}
                      key={asset.id}
                    >
                      <img
                        src={stickerPackAssetSource(asset)}
                        alt=""
                        width={asset.width}
                        height={asset.height}
                        loading="lazy"
                        decoding="async"
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="photo-booth-next"
                  aria-label="Continue to print"
                  onClick={onPreparePrint}
                >
                  <ArrowIcon />
                </button>
              </>
            ) : null}

            {step === "print" ? (
              <div
                className="photo-booth-print-message"
                aria-live={isPrinting ? "off" : "polite"}
              >
                <strong>
                  {isPrinting
                    ? printProgress === 0
                      ? "Getting your photo ready…"
                      : `Sending to printer — ${printProgress}%`
                    : printState.action === "print"
                    ? "Big yellow button = print"
                    : "Ask a grown-up to connect the printer"}
                </strong>
                <span>
                  {isPrinting
                    ? "Keep this screen open until the label is sent."
                    : printerName
                    ? `${printerName} · ${copies} ${copies === 1 ? "copy" : "copies"}`
                    : "Tap the lock for printer setup."}
                </span>
              </div>
            ) : null}
          </footer>
        </>
      )}

      {grownUpOpen ? (
        <div className="photo-booth-modal-backdrop">
          <section
            className="photo-booth-grown-up"
            role="dialog"
            aria-modal="true"
            aria-labelledby="grown-up-title"
          >
            <h2 id="grown-up-title">Grown-up setup</h2>
            <p>Set this once, then hand the iPad back.</p>
            <div className="photo-booth-setting-row">
              <span>Printer</span>
              <strong>{printState.title}</strong>
            </div>
            <p className="photo-booth-setting-detail">{printState.detail}</p>
            {printState.action === "install-bluefy" ? (
              <a
                className="button primary photo-booth-setup-action"
                href="https://apps.apple.com/us/app/bluefy-web-ble-browser/id1492822055"
                target="_blank"
                rel="noreferrer"
              >
                Install Bluefy
              </a>
            ) : printState.action === "change-browser" ? (
              <p className="photo-booth-setting-detail">
                Open this page in Chrome or Edge. On iPad, use Bluefy.
              </p>
            ) : (
              <button
                type="button"
                className="button primary photo-booth-setup-action"
                onClick={onConnect}
                disabled={printState.kind === "connecting" || printState.kind === "printing"}
              >
                {printerName ? "Change printer" : "Connect printer"}
              </button>
            )}
            <PhotoBoothPaperControls
              presetId={presetId}
              orientation={orientation}
              followsDeviceOrientation={followsDeviceOrientation}
              onPresetChange={onPresetChange}
              onOrientationChange={onOrientationChange}
            />
            <div className="photo-booth-setting-row">
              <span>Offline</span>
              <strong>{offlineLabel}</strong>
            </div>
            <div className="photo-booth-setting-row">
              <span>Copies</span>
              <span className="photo-booth-copy-stepper">
                <button
                  type="button"
                  aria-label="Fewer copies"
                  onClick={() => onCopiesChange(Math.max(1, copies - 1))}
                  disabled={copies <= 1}
                >
                  −
                </button>
                <strong>{copies}</strong>
                <button
                  type="button"
                  aria-label="More copies"
                  onClick={() => onCopiesChange(Math.min(9, copies + 1))}
                  disabled={copies >= 9}
                >
                  +
                </button>
              </span>
            </div>
            <button
              type="button"
              className="photo-booth-modal-close"
              onClick={() => setGrownUpOpen(false)}
            >
              Done
            </button>
          </section>
        </div>
      ) : null}

      {complete ? (
        <div className="photo-booth-modal-backdrop">
          <section
            className="photo-booth-complete"
            role="dialog"
            aria-modal="true"
            aria-labelledby="photo-booth-complete-title"
          >
            <span className="photo-booth-complete-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="m5 12 4 4L19 6" />
              </svg>
            </span>
            <h2 id="photo-booth-complete-title">All done!</h2>
            <p>Your photo is coming out of the printer.</p>
            <button type="button" onClick={startOver}>
              Make another
            </button>
          </section>
        </div>
      ) : null}
    </main>
  );
}
