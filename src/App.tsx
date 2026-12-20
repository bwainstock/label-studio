import {
  ChangeEvent,
  ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import LabelCanvas, {
  EDITOR_PIXELS_PER_MM,
  LabelCanvasHandle,
} from "./LabelCanvas";
import CameraCaptureModal, {
  type CameraCapture,
} from "./CameraCapture";
import { needsBluefy } from "./browserSupport";
import {
  appendGraffitiGesture,
  clearGraffitiLayer,
  createGraffitiLayer,
  createLabelFrameLayer,
  createPhotoLayer,
  createQrLayer,
  createStickerLayer,
  createTextLayer,
  duplicateLayer,
  EditorDocument,
  EditorLayer,
  layerDisplayName,
  moveLayer,
  PhotoLayer,
  removeLayer,
  updateLayer,
} from "./editorModel";
import {
  type GraffitiBrush,
  type GraffitiGesture,
  type SprayPattern,
} from "./graffiti";
import {
  getDesignDimensions,
  LABEL_PRESETS,
  Orientation,
} from "./labelPresets";
import {
  historyShortcutFor,
  layerShortcutFor,
} from "./layerShortcuts";
import {
  startOfflineCache,
  subscribeOfflineCache,
  type OfflineCacheState,
} from "./offlineCache";
import {
  createQuickStartDocument,
  type QuickStartTemplate,
} from "./quickStartTemplates";
import {
  createThermalPreviewCanvas,
  discoverPrinter,
  isWebBluetoothSupported,
  printCanvas,
  PrinterConnection,
} from "./printer";
import { getSticker } from "./stickerCatalog";
import {
  STICKER_PACK_CATALOG,
  stickerPackAssetSource,
  stickerPackStickerId,
} from "./stickerPackCatalog";
import { useHistoryState } from "./useHistoryState";

type Notice = { kind: "success" | "error" | "info"; message: string } | null;

const BLUEFY_APP_STORE_URL =
  "https://apps.apple.com/us/app/bluefy-web-ble-browser/id1492822055";
const STICKERS_PER_PAGE = 24;
const PRINT_ANIMATION_FRAMES = [
  "PRINTING [|]   ",
  "PRINTING [/] . ",
  "PRINTING [-] ..",
  "PRINTING [\\]...",
];

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select"))
  );
}

function stickerPackAssetCount(packId: string, categoryId?: string): number {
  return STICKER_PACK_CATALOG.assets.filter(
    (asset) =>
      asset.packId === packId &&
      (categoryId === undefined || asset.categoryId === categoryId),
  ).length;
}

function offlineCacheLabel(cache: OfflineCacheState): string {
  if (cache.phase === "downloading") {
    return `Offline ${cache.completed.toLocaleString()} / ${cache.total.toLocaleString()}`;
  }
  if (cache.phase === "ready") return "Ready offline";
  if (cache.phase === "unsupported") return "Offline unavailable";
  if (cache.phase === "error") return "Retry offline cache";
  return "Preparing offline...";
}

function offlineCacheTitle(cache: OfflineCacheState): string {
  if (cache.phase === "downloading") {
    return "Keep this page open until all sticker libraries are cached.";
  }
  if (cache.phase === "ready") {
    return cache.persistent
      ? "The app and all sticker libraries are stored for offline use."
      : "The app is ready offline, but this browser may evict cached data later.";
  }
  if (cache.phase === "unsupported" || cache.phase === "error") {
    return cache.message;
  }
  return "Preparing the app and sticker libraries for offline use.";
}

interface PanelSectionProps {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}

function PanelSection({ title, meta, children }: PanelSectionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const contentId = useId();

  return (
    <section className="panel-section">
      <button
        type="button"
        className="panel-section-toggle"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className="section-label">{title}</span>
        {meta ? <span className="section-summary-meta">{meta}</span> : null}
        <span className="panel-section-chevron" aria-hidden="true" />
      </button>
      <div id={contentId} className="panel-section-content" hidden={!isOpen}>
        {children}
      </div>
    </section>
  );
}

function App() {
  const canvasRef = useRef<LabelCanvasHandle>(null);
  const quickStartPhotoInputRef = useRef<HTMLInputElement>(null);
  const initialDocument = useMemo<EditorDocument>(
    () => createQuickStartDocument("blank", 0, 0),
    [],
  );
  const {
    state: document,
    setState: setDocument,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useHistoryState(initialDocument);

  const [presetId, setPresetId] = useState("4x6");
  const [orientation, setOrientation] = useState<Orientation>("portrait");
  const [showQuickStart, setShowQuickStart] = useState(true);
  const [selection, setSelection] = useState<string | null>(null);
  const [newText, setNewText] = useState("");
  const [qrValue, setQrValue] = useState("https://printer.b4rry.net");
  const [stickerPackId, setStickerPackId] = useState("open-stickers");
  const [stickerPackCategoryId, setStickerPackCategoryId] = useState("");
  const [stickerPackPage, setStickerPackPage] = useState(0);
  const [graffitiEnabled, setGraffitiEnabled] = useState(false);
  const [graffitiTool, setGraffitiTool] = useState<"pen" | "spray">("pen");
  const [graffitiWidth, setGraffitiWidth] = useState(8);
  const [sprayPattern, setSprayPattern] = useState<SprayPattern>("mist");
  const [offlineCache, setOfflineCache] = useState<OfflineCacheState>({
    phase: "preparing",
    completed: 0,
    total: 0,
  });
  const [thermalPreviewUrl, setThermalPreviewUrl] = useState<string | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [connection, setConnection] = useState<PrinterConnection | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printAnimationFrame, setPrintAnimationFrame] = useState(0);
  const [copies, setCopies] = useState(1);
  const [density, setDensity] = useState(8);
  const [threshold, setThreshold] = useState(150);
  const [dither, setDither] = useState(true);
  const [invert, setInvert] = useState(false);

  const iosNeedsBluefy = needsBluefy(
    {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      maxTouchPoints: navigator.maxTouchPoints,
    },
    isWebBluetoothSupported(),
  );
  const [showBluefyPrompt, setShowBluefyPrompt] = useState(
    () => iosNeedsBluefy && localStorage.getItem("bluefy-prompt-dismissed") !== "true",
  );

  useEffect(() => {
    const unsubscribe = subscribeOfflineCache(setOfflineCache);
    void startOfflineCache();
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isPrinting) {
      setPrintAnimationFrame(0);
      return;
    }
    const timer = window.setInterval(
      () =>
        setPrintAnimationFrame(
          (current) => (current + 1) % PRINT_ANIMATION_FRAMES.length,
        ),
      140,
    );
    return () => window.clearInterval(timer);
  }, [isPrinting]);

  const preset = LABEL_PRESETS.find((candidate) => candidate.id === presetId)!;
  const mediaDimensions = useMemo(
    () => ({ widthMm: preset.widthMm, heightMm: preset.heightMm }),
    [preset],
  );
  const designDimensions = useMemo(
    () => getDesignDimensions(mediaDimensions, orientation),
    [mediaDimensions, orientation],
  );
  const stageWidth = designDimensions.widthMm * EDITOR_PIXELS_PER_MM;
  const stageHeight = designDimensions.heightMm * EDITOR_PIXELS_PER_MM;
  const selectedLayer =
    document.layers.find((layer) => layer.id === selection) ?? null;
  const photoLayer =
    document.layers.find((layer): layer is PhotoLayer => layer.kind === "photo") ??
    null;
  const graffitiLayer =
    document.layers.find((layer) => layer.kind === "graffiti") ?? null;
  const graffitiBrush: GraffitiBrush | null = graffitiEnabled
    ? graffitiTool === "pen"
      ? { tool: "pen", width: graffitiWidth }
      : {
          tool: "spray",
          width: graffitiWidth,
          pattern: sprayPattern,
        }
    : null;
  const selectedStickerPack =
    STICKER_PACK_CATALOG.packs.find((pack) => pack.id === stickerPackId) ??
    STICKER_PACK_CATALOG.packs[0];
  const activeStickerPackCategory =
    selectedStickerPack?.categories.find(
      (category) => category.id === stickerPackCategoryId,
    ) ?? selectedStickerPack?.categories[0];
  const selectedStickerPackAssets = selectedStickerPack
    ? STICKER_PACK_CATALOG.assets.filter(
        (asset) =>
          asset.packId === selectedStickerPack.id &&
          asset.categoryId === activeStickerPackCategory?.id,
      )
    : [];
  const stickerPackPageCount = Math.max(
    1,
    Math.ceil(selectedStickerPackAssets.length / STICKERS_PER_PAGE),
  );
  const safeStickerPackPage = Math.min(
    stickerPackPage,
    stickerPackPageCount - 1,
  );
  const visibleStickerPackAssets = selectedStickerPackAssets.slice(
    safeStickerPackPage * STICKERS_PER_PAGE,
    (safeStickerPackPage + 1) * STICKERS_PER_PAGE,
  );

  useEffect(() => {
    if (graffitiEnabled && (!graffitiLayer || graffitiLayer.locked)) {
      setGraffitiEnabled(false);
    }
  }, [graffitiEnabled, graffitiLayer]);

  useEffect(() => {
    if (thermalPreviewUrl || showBluefyPrompt || showCamera) return;

    function handleHistoryShortcut(event: KeyboardEvent) {
      if (isEditableTarget(event.target)) return;
      const shortcut = historyShortcutFor(event);
      if (!shortcut) return;
      event.preventDefault();
      if (shortcut === "undo") undo();
      else redo();
    }

    window.addEventListener("keydown", handleHistoryShortcut);
    return () => window.removeEventListener("keydown", handleHistoryShortcut);
  }, [redo, showBluefyPrompt, showCamera, thermalPreviewUrl, undo]);

  useEffect(() => {
    setDocument((current) => {
      let changed = false;
      const layers = current.layers.map((layer) => {
        if (
          layer.kind !== "sticker" ||
          !getSticker(layer.stickerId)?.frameInset ||
          (layer.x === 0 &&
            layer.y === 0 &&
            layer.width === stageWidth &&
            layer.height === stageHeight &&
            layer.rotation === 0 &&
            layer.scaleX === 1 &&
            layer.scaleY === 1)
        ) {
          return layer;
        }
        changed = true;
        return {
          ...layer,
          x: 0,
          y: 0,
          width: stageWidth,
          height: stageHeight,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
        };
      });
      return changed ? { layers } : current;
    });
  }, [setDocument, stageHeight, stageWidth]);

  useEffect(() => {
    if (!selection || thermalPreviewUrl || showBluefyPrompt || showCamera) return;
    const selectedId = selection;

    function handleLayerShortcut(event: KeyboardEvent) {
      if (isEditableTarget(event.target)) return;
      const shortcut = layerShortcutFor(event);
      if (!shortcut) return;
      event.preventDefault();

      if (shortcut === "duplicate") {
        setDocument((current) => {
          const result = duplicateLayer(current, selectedId);
          setSelection(result.duplicatedId);
          return result.document;
        });
      } else if (shortcut === "forward" || shortcut === "backward") {
        setDocument((current) => moveLayer(current, selectedId, shortcut));
      } else if (shortcut === "center-horizontal") {
        canvasRef.current?.centerSelection("horizontal");
      } else if (shortcut === "center-vertical") {
        canvasRef.current?.centerSelection("vertical");
      } else if (shortcut === "toggle-lock") {
        setDocument((current) => {
          const layer = current.layers.find(
            (candidate) => candidate.id === selectedId,
          );
          return layer
            ? updateLayer(current, selectedId, { locked: !layer.locked })
            : current;
        });
      } else {
        if (selectedLayer?.kind === "graffiti") setGraffitiEnabled(false);
        setDocument((current) => removeLayer(current, selectedId));
        setSelection(null);
      }
    }

    window.addEventListener("keydown", handleLayerShortcut);
    return () => window.removeEventListener("keydown", handleLayerShortcut);
  }, [
    selection,
    selectedLayer,
    setDocument,
    showBluefyPrompt,
    showCamera,
    thermalPreviewUrl,
  ]);

  function placePhoto(
    source: Pick<PhotoLayer, "naturalWidth" | "naturalHeight">,
    mode: "fit" | "fill",
  ): Pick<PhotoLayer, "x" | "y" | "width" | "height"> {
    const scale =
      mode === "fill"
        ? Math.max(stageWidth / source.naturalWidth, stageHeight / source.naturalHeight)
        : Math.min(stageWidth / source.naturalWidth, stageHeight / source.naturalHeight);
    const width = source.naturalWidth * scale;
    const height = source.naturalHeight * scale;
    return {
      width,
      height,
      x: (stageWidth - width) / 2,
      y: (stageHeight - height) / 2,
    };
  }

  function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const src = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      addPhotoSource(src, image.naturalWidth, image.naturalHeight);
    };
    image.onerror = () => {
      URL.revokeObjectURL(src);
      setNotice({ kind: "error", message: "That image could not be opened." });
    };
    image.src = src;
    event.target.value = "";
  }

  function addPhotoSource(
    src: string,
    naturalWidth: number,
    naturalHeight: number,
  ) {
    const photo = createPhotoLayer(
      src,
      naturalWidth,
      naturalHeight,
      placePhoto({ naturalWidth, naturalHeight }, "fill"),
    );
    setDocument((current) => ({
      layers: [
        photo,
        ...current.layers.filter((layer) => layer.kind !== "photo"),
      ],
    }));
    setShowQuickStart(false);
    setSelection(photo.id);
    setNotice({
      kind: "info",
      message: "Drag or resize the photo to crop it inside the label.",
    });
  }

  function handleCameraCapture(capture: CameraCapture) {
    addPhotoSource(
      capture.src,
      capture.naturalWidth,
      capture.naturalHeight,
    );
    setShowCamera(false);
  }

  function reframePhoto(mode: "fit" | "fill") {
    if (!photoLayer) return;
    setDocument((current) =>
      updateLayer(current, photoLayer.id, {
        ...placePhoto(photoLayer, mode),
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
      }),
    );
    setSelection(photoLayer.id);
  }

  function addText() {
    const layer = createTextLayer(newText.trim() || "New text");
    layer.x = 24;
    layer.y = 24 + document.layers.filter((item) => item.kind === "text").length * 34;
    setDocument((current) => ({ layers: [...current.layers, layer] }));
    setShowQuickStart(false);
    setSelection(layer.id);
    setNewText("");
  }

  function addQr() {
    const layer = createQrLayer(qrValue.trim() || " ");
    layer.x = (stageWidth - layer.width) / 2;
    layer.y = (stageHeight - layer.height) / 2;
    setDocument((current) => ({ layers: [...current.layers, layer] }));
    setShowQuickStart(false);
    setSelection(layer.id);
  }

  function addSticker(stickerId: string) {
    const sticker = getSticker(stickerId);
    const layer = sticker?.frameInset
      ? createLabelFrameLayer(stickerId, stageWidth, stageHeight)
      : createStickerLayer(
          stickerId,
          sticker
            ? { width: sticker.naturalWidth, height: sticker.naturalHeight }
            : undefined,
        );
    if (!sticker?.frameInset) {
      layer.x = (stageWidth - layer.width) / 2;
      layer.y = (stageHeight - layer.height) / 2;
    }
    setDocument((current) => ({ layers: [...current.layers, layer] }));
    setShowQuickStart(false);
    setSelection(layer.id);
  }

  function startGraffiti() {
    if (graffitiLayer) {
      if (graffitiLayer.locked) {
        setNotice({
          kind: "error",
          message: "Unlock the graffiti layer before drawing.",
        });
        return;
      }
      if (graffitiLayer.hidden) {
        setDocument((current) =>
          updateLayer(current, graffitiLayer.id, { hidden: false }),
        );
      }
      setSelection(graffitiLayer.id);
    } else {
      const layer = createGraffitiLayer();
      setDocument((current) => ({ layers: [...current.layers, layer] }));
      setSelection(layer.id);
    }
    setShowQuickStart(false);
    setGraffitiEnabled(true);
  }

  function startQuickLabel(template: QuickStartTemplate) {
    if (template === "blank") {
      setSelection(null);
      setShowQuickStart(false);
      return;
    }

    if (template === "shipping") {
      const shippingPreset = LABEL_PRESETS.find((candidate) => candidate.id === "4x6")!;
      const width = shippingPreset.widthMm * EDITOR_PIXELS_PER_MM;
      const height = shippingPreset.heightMm * EDITOR_PIXELS_PER_MM;
      setPresetId(shippingPreset.id);
      setOrientation("portrait");
      setDocument(createQuickStartDocument(template, width, height));
    } else {
      setDocument(createQuickStartDocument(template, stageWidth, stageHeight));
    }
    setSelection(null);
    setShowQuickStart(false);
  }

  function finishGraffiti() {
    setGraffitiEnabled(false);
  }

  function addGraffitiGesture(layerId: string, gesture: GraffitiGesture) {
    setDocument((current) =>
      appendGraffitiGesture(current, layerId, gesture),
    );
    setSelection(layerId);
  }

  function clearGraffiti() {
    if (!graffitiLayer) return;
    setDocument((current) => clearGraffitiLayer(current, graffitiLayer.id));
    setSelection(graffitiLayer.id);
  }

  function updateSelectedLayer(patch: Partial<EditorLayer>) {
    if (!selection) return;
    setDocument((current) => updateLayer(current, selection, patch));
  }

  function deleteSelection() {
    if (!selection) return;
    if (selectedLayer?.kind === "graffiti") setGraffitiEnabled(false);
    setDocument((current) => removeLayer(current, selection));
    setSelection(null);
  }

  function duplicateSelection() {
    if (!selection) return;
    setDocument((current) => {
      const result = duplicateLayer(current, selection);
      setSelection(result.duplicatedId);
      return result.document;
    });
  }

  function moveSelection(direction: "forward" | "backward") {
    if (!selection) return;
    setDocument((current) => moveLayer(current, selection, direction));
  }

  function dismissBluefyPrompt() {
    localStorage.setItem("bluefy-prompt-dismissed", "true");
    setShowBluefyPrompt(false);
  }

  async function handleDiscover() {
    setIsConnecting(true);
    setNotice(null);
    try {
      const nextConnection = await discoverPrinter(() => {
        setConnection(null);
        setNotice({ kind: "error", message: "Printer disconnected." });
      });
      setConnection(nextConnection);
      setNotice({
        kind: "success",
        message: `Connected to ${nextConnection.device.name ?? "PL70e-BT"}.`,
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Could not connect to the printer.",
      });
    } finally {
      setIsConnecting(false);
    }
  }

  function exportPrintCanvas() {
    const canvas = canvasRef.current?.exportPrintCanvas(
      mediaDimensions.widthMm,
      mediaDimensions.heightMm,
    );
    if (!canvas) throw new Error("The label preview is not ready.");
    return canvas;
  }

  function handleThermalPreview() {
    try {
      const preview = createThermalPreviewCanvas(exportPrintCanvas(), {
        threshold,
        dither,
        invert,
      });
      setThermalPreviewUrl(preview.toDataURL("image/png"));
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Could not create the preview.",
      });
    }
  }

  async function handlePrint() {
    if (!connection) {
      setNotice({ kind: "error", message: "Discover and connect to a printer first." });
      return;
    }
    setIsPrinting(true);
    setNotice({ kind: "info", message: "Preparing thermal bitmap..." });
    try {
      await printCanvas(
        connection,
        exportPrintCanvas(),
        {
          ...mediaDimensions,
          copies,
          density,
          threshold,
          dither,
          invert,
        },
        () => {},
      );
      setNotice({ kind: "success", message: "Label sent to the printer." });
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Printing failed.",
      });
    } finally {
      setIsPrinting(false);
    }
  }

  function layerName(layer: EditorLayer) {
    if (layer.kind === "sticker") {
      return getSticker(layer.stickerId)?.name ?? "Sticker";
    }
    return layerDisplayName(layer);
  }

  return (
    <main>
      <header className="topbar">
        <div>
          <p className="eyebrow">PL70E-BT / 203 DPI</p>
          <h1>Nelko Label Studio</h1>
        </div>
        <div className="printer-actions">
          {offlineCache.phase === "error" ? (
            <button
              className="offline-cache-pill error"
              title={offlineCacheTitle(offlineCache)}
              onClick={() => void startOfflineCache({ retry: true })}
            >
              <span className="offline-status-dot" />
              {offlineCacheLabel(offlineCache)}
            </button>
          ) : (
            <span
              className={`offline-cache-pill ${offlineCache.phase}`}
              title={offlineCacheTitle(offlineCache)}
              aria-live="polite"
            >
              <span className="offline-status-dot" />
              {offlineCacheLabel(offlineCache)}
            </span>
          )}
          <span className={`connection-pill ${connection ? "connected" : ""}`}>
            <span className="status-dot" />
            {connection ? connection.device.name : "No printer"}
          </span>
          <button className="button secondary" onClick={handleDiscover} disabled={isConnecting}>
            {isConnecting ? "Searching..." : connection ? "Change printer" : "Discover printer"}
          </button>
        </div>
      </header>

      {iosNeedsBluefy ? (
        <div className="browser-warning ios-warning">
          Printing on iPhone requires{" "}
          <a href={BLUEFY_APP_STORE_URL} target="_blank" rel="noreferrer">
            Bluefy Web BLE Browser
          </a>
          . Install it, then open this site inside Bluefy.
        </div>
      ) : !isWebBluetoothSupported() ? (
        <div className="browser-warning">
          Web Bluetooth is unavailable in this browser. Open this page in Chrome or Edge.
        </div>
      ) : null}

      {showBluefyPrompt ? (
        <div className="modal-backdrop">
          <section className="bluefy-modal" role="dialog" aria-modal="true">
            <p className="section-label">iPhone Bluetooth setup</p>
            <h2>Install Bluefy to print</h2>
            <p>
              Safari and Chrome on iPhone cannot connect directly to Bluetooth printers. Bluefy
              adds Web Bluetooth support and works with this label studio.
            </p>
            <ol>
              <li>Install Bluefy from the App Store.</li>
              <li>Open printer.b4rry.net inside Bluefy.</li>
              <li>Tap Discover printer and select your PL70e-BT.</li>
            </ol>
            <div className="modal-actions">
              <a className="button primary app-store-button" href={BLUEFY_APP_STORE_URL}>
                Install Bluefy
              </a>
              <button className="button quiet" onClick={dismissBluefyPrompt}>
                Not now
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {thermalPreviewUrl ? (
        <div className="modal-backdrop">
          <section className="thermal-preview-modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div>
                <p className="section-label">Exact print bitmap</p>
                <h2>Thermal preview</h2>
              </div>
              <button className="button quiet" onClick={() => setThermalPreviewUrl(null)}>
                Close
              </button>
            </div>
            <div className="thermal-preview-image">
              <img src={thermalPreviewUrl} alt="Black and white thermal print preview" />
            </div>
            <p>
              This preview uses the current threshold, dithering, inversion, orientation, and
              physical label size.
            </p>
          </section>
        </div>
      ) : null}

      {showCamera ? (
        <CameraCaptureModal
          onCapture={handleCameraCapture}
          onClose={() => setShowCamera(false)}
        />
      ) : null}

      <div className="workspace">
        <aside className="panel controls-panel">
          <PanelSection title="Label">
            <label>
              Standard size
              <select value={presetId} onChange={(event) => setPresetId(event.target.value)}>
                {LABEL_PRESETS.map((option) => (
                  <option value={option.id} key={option.id}>
                    {option.name} · {option.note}
                  </option>
                ))}
              </select>
            </label>
            <div className="segmented">
              <button
                className={orientation === "portrait" ? "active" : ""}
                onClick={() => setOrientation("portrait")}
              >
                Portrait
              </button>
              <button
                className={orientation === "landscape" ? "active" : ""}
                onClick={() => setOrientation("landscape")}
              >
                Landscape
              </button>
            </div>
            <p className="dimension-readout">
              {designDimensions.widthMm.toFixed(1)} × {designDimensions.heightMm.toFixed(1)} mm
            </p>
          </PanelSection>

          <PanelSection title="Edit history" meta={`${document.layers.length} layers`}>
            <div className="button-row">
              <button
                className="button quiet shortcut-button"
                onClick={undo}
                disabled={!canUndo}
                aria-keyshortcuts="Meta+Z Control+Z"
              >
                <span>Undo</span>
                <kbd>⌘Z</kbd>
              </button>
              <button
                className="button quiet shortcut-button"
                onClick={redo}
                disabled={!canRedo}
                aria-keyshortcuts="Meta+Shift+Z Control+Shift+Z"
              >
                <span>Redo</span>
                <kbd>⌘⇧Z</kbd>
              </button>
            </div>
          </PanelSection>

          <PanelSection title="Photo">
            <div className="photo-source-grid">
              <label className="upload-button">
                Upload photo
                <input type="file" accept="image/*" onChange={handlePhotoUpload} />
              </label>
              <button
                type="button"
                className="upload-button"
                onClick={() => setShowCamera(true)}
              >
                Take photo
              </button>
            </div>
            <div className="button-row">
              <button className="button quiet" onClick={() => reframePhoto("fill")} disabled={!photoLayer}>
                Fill / crop
              </button>
              <button className="button quiet" onClick={() => reframePhoto("fit")} disabled={!photoLayer}>
                Fit
              </button>
            </div>
            <p className="help-text">Drag to move. Use the handles to resize, rotate, and crop.</p>
          </PanelSection>

          <PanelSection title="Text overlay">
            <div className="inline-input">
              <input
                value={newText}
                onChange={(event) => setNewText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") addText();
                }}
                placeholder="Add label text"
              />
              <button className="button primary compact" onClick={addText}>
                Add
              </button>
            </div>
            {selectedLayer?.kind === "text" ? (
              <div className="selection-controls">
                <label>
                  Selected text
                  <textarea
                    value={selectedLayer.text}
                    rows={2}
                    onChange={(event) => updateSelectedLayer({ text: event.target.value })}
                  />
                </label>
                <label>
                  Font size
                  <input
                    type="range"
                    min="10"
                    max="96"
                    value={selectedLayer.fontSize}
                    onChange={(event) =>
                      updateSelectedLayer({ fontSize: Number(event.target.value) })
                    }
                  />
                </label>
              </div>
            ) : null}
          </PanelSection>

          <PanelSection title="QR code">
            <label>
              Link or text
              <textarea
                value={qrValue}
                rows={2}
                onChange={(event) => setQrValue(event.target.value)}
              />
            </label>
            <button className="button primary full-button" onClick={addQr}>
              Add QR code
            </button>
            {selectedLayer?.kind === "qr" ? (
              <label>
                Selected QR value
                <textarea
                  value={selectedLayer.value}
                  rows={2}
                  onChange={(event) => updateSelectedLayer({ value: event.target.value })}
                />
              </label>
            ) : null}
          </PanelSection>

          <PanelSection
            title="Graffiti"
            meta={
              graffitiEnabled
                ? "Drawing"
                : graffitiLayer
                  ? `${graffitiLayer.gestures.length} marks`
                  : undefined
            }
          >
            <button
              className={`button full-button ${graffitiEnabled ? "secondary" : "primary"}`}
              onClick={graffitiEnabled ? finishGraffiti : startGraffiti}
            >
              {graffitiEnabled ? "Done drawing" : "Start graffiti"}
            </button>
            <div className="segmented graffiti-tools">
              <button
                className={graffitiTool === "pen" ? "active" : ""}
                aria-pressed={graffitiTool === "pen"}
                onClick={() => setGraffitiTool("pen")}
              >
                Pen
              </button>
              <button
                className={graffitiTool === "spray" ? "active" : ""}
                aria-pressed={graffitiTool === "spray"}
                onClick={() => setGraffitiTool("spray")}
              >
                Spray
              </button>
            </div>
            <label>
              Line width
              <div className="range-value">
                <input
                  type="range"
                  min="2"
                  max="24"
                  value={graffitiWidth}
                  onChange={(event) =>
                    setGraffitiWidth(Number(event.target.value))
                  }
                />
                <span>{graffitiWidth}</span>
              </div>
            </label>
            {graffitiTool === "spray" ? (
              <label>
                Spray pattern
                <select
                  value={sprayPattern}
                  onChange={(event) =>
                    setSprayPattern(event.target.value as SprayPattern)
                  }
                >
                  <option value="mist">Fine mist</option>
                  <option value="dense">Dense spray</option>
                  <option value="splatter">Wide splatter</option>
                </select>
              </label>
            ) : null}
            <p className="graffiti-help">
              Draw directly on the label. Each completed gesture is one undo step.
            </p>
            <button
              className="button danger quiet full-button"
              onClick={clearGraffiti}
              disabled={!graffitiLayer?.gestures.length || graffitiLayer.locked}
            >
              Clear graffiti
            </button>
          </PanelSection>

          <PanelSection title="Stickers">
            <label>
              Library
              <select
                value={selectedStickerPack?.id ?? ""}
                onChange={(event) => {
                  setStickerPackId(event.target.value);
                  setStickerPackCategoryId("");
                  setStickerPackPage(0);
                }}
              >
                {STICKER_PACK_CATALOG.packs.map((pack) => (
                  <option value={pack.id} key={pack.id}>
                    {pack.name} ({stickerPackAssetCount(pack.id)})
                  </option>
                ))}
              </select>
            </label>
            {selectedStickerPack && activeStickerPackCategory ? (
              <>
                <label>
                  Category
                  <select
                    value={activeStickerPackCategory.id}
                    onChange={(event) => {
                      setStickerPackCategoryId(event.target.value);
                      setStickerPackPage(0);
                    }}
                  >
                    {selectedStickerPack.categories.map((category) => (
                      <option value={category.id} key={category.id}>
                        {category.name} (
                        {stickerPackAssetCount(
                          selectedStickerPack.id,
                          category.id,
                        )}
                        )
                      </option>
                    ))}
                  </select>
                </label>
                <div className="sticker-grid sticker-pack-grid">
                  {visibleStickerPackAssets.map((asset) => (
                    <button
                      key={asset.id}
                      title={asset.name}
                      onClick={() => addSticker(stickerPackStickerId(asset))}
                    >
                      <img
                        src={stickerPackAssetSource(asset)}
                        alt=""
                        className={asset.frame ? "frame-sticker-preview" : undefined}
                        loading="lazy"
                        decoding="async"
                      />
                      <small>{asset.name}</small>
                    </button>
                  ))}
                </div>
                {stickerPackPageCount > 1 ? (
                  <div className="sticker-pagination">
                    <button
                      className="button quiet"
                      disabled={safeStickerPackPage === 0}
                      onClick={() =>
                        setStickerPackPage(safeStickerPackPage - 1)
                      }
                    >
                      Previous
                    </button>
                    <span>
                      {safeStickerPackPage + 1} / {stickerPackPageCount}
                    </span>
                    <button
                      className="button quiet"
                      disabled={
                        safeStickerPackPage + 1 >= stickerPackPageCount
                      }
                      onClick={() =>
                        setStickerPackPage(safeStickerPackPage + 1)
                      }
                    >
                      Next
                    </button>
                  </div>
                ) : null}
                <p className="sticker-attribution">
                  {selectedStickerPack.name} by{" "}
                  <a
                    href={selectedStickerPack.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selectedStickerPack.creator}
                  </a>
                  .{" "}
                  <a
                    href={selectedStickerPack.licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selectedStickerPack.licenseName}
                  </a>
                  .
                </p>
              </>
            ) : (
              <p className="catalog-status error">Sticker packs are unavailable.</p>
            )}
          </PanelSection>

          <PanelSection title="Layers" meta="Top first">
            <div className="layer-list">
              {[...document.layers].reverse().map((layer) => (
                <div
                  className={`layer-row ${selection === layer.id ? "selected" : ""}`}
                  key={layer.id}
                >
                  <button className="layer-name" onClick={() => setSelection(layer.id)}>
                    {layerName(layer)}
                  </button>
                  <button
                    className="layer-toggle"
                    onClick={() =>
                      setDocument((current) =>
                        updateLayer(current, layer.id, { hidden: !layer.hidden }),
                      )
                    }
                  >
                    {layer.hidden ? "Show" : "Hide"}
                  </button>
                  <button
                    className="layer-toggle"
                    onClick={() =>
                      setDocument((current) =>
                        updateLayer(current, layer.id, { locked: !layer.locked }),
                      )
                    }
                  >
                    {layer.locked ? "Unlock" : "Lock"}
                  </button>
                </div>
              ))}
            </div>
          </PanelSection>

          <PanelSection title="Selected layer">
            <div className="layer-tool-grid">
              <button
                className="button quiet shortcut-button"
                onClick={duplicateSelection}
                disabled={!selection}
                aria-keyshortcuts="Meta+D Control+D"
              >
                <span>Duplicate</span>
                <kbd>⌘D</kbd>
              </button>
              <button
                className="button quiet shortcut-button"
                onClick={() => moveSelection("forward")}
                disabled={!selection}
                aria-keyshortcuts="Meta+] Control+]"
              >
                <span>Forward</span>
                <kbd>⌘]</kbd>
              </button>
              <button
                className="button quiet shortcut-button"
                onClick={() => moveSelection("backward")}
                disabled={!selection}
                aria-keyshortcuts="Meta+[ Control+["
              >
                <span>Backward</span>
                <kbd>⌘[</kbd>
              </button>
              <button
                className="button quiet shortcut-button"
                onClick={() => canvasRef.current?.centerSelection("horizontal")}
                disabled={!selection}
                aria-keyshortcuts="Alt+H"
              >
                <span>Center H</span>
                <kbd>⌥H</kbd>
              </button>
              <button
                className="button quiet shortcut-button"
                onClick={() => canvasRef.current?.centerSelection("vertical")}
                disabled={!selection}
                aria-keyshortcuts="Alt+V"
              >
                <span>Center V</span>
                <kbd>⌥V</kbd>
              </button>
              <button
                className="button quiet shortcut-button"
                onClick={() =>
                  selectedLayer &&
                  updateSelectedLayer({ locked: !selectedLayer.locked })
                }
                disabled={!selectedLayer}
                aria-keyshortcuts="Meta+Shift+L Control+Shift+L"
              >
                <span>{selectedLayer?.locked ? "Unlock" : "Lock"}</span>
                <kbd>⌘⇧L</kbd>
              </button>
            </div>
            <button
              className="button danger quiet shortcut-button delete-layer-button"
              onClick={deleteSelection}
              disabled={!selection}
              aria-keyshortcuts="Backspace Delete"
            >
              <span>Delete selected layer</span>
              <kbd>⌫</kbd>
            </button>
          </PanelSection>
        </aside>

        <section className="canvas-column">
          <div className="canvas-heading">
            <div>
              <p className="section-label">Canvas</p>
              <h2>{graffitiEnabled ? "Graffiti mode" : "Compose your label"}</h2>
            </div>
            <p>
              {graffitiEnabled
                ? "Draw on the label with pen or spray."
                : "Anything outside the white label is cropped."}
            </p>
          </div>
          <div className="canvas-viewport">
            {showQuickStart && document.layers.length === 0 ? (
              <section className="quick-start" aria-labelledby="quick-start-title">
                <div className="quick-start-copy">
                  <p className="quick-start-kicker">Fresh roll, first label</p>
                  <h2 id="quick-start-title">What are you making?</h2>
                  <p>
                    Start clean or choose a useful layout. Everything stays in
                    this browser until you print.
                  </p>
                </div>
                <div className="quick-start-options">
                  <button
                    type="button"
                    className="quick-start-option"
                    onClick={() => startQuickLabel("blank")}
                  >
                    <span className="quick-start-preview blank-preview" aria-hidden="true" />
                    <span>
                      <strong>Blank label</strong>
                      <small>Build from an empty sheet</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="quick-start-option"
                    onClick={() => startQuickLabel("shipping")}
                  >
                    <span className="quick-start-preview shipping-preview" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span>
                      <strong>Shipping label</strong>
                      <small>Editable 4 × 6 address layout</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="quick-start-option"
                    onClick={() => quickStartPhotoInputRef.current?.click()}
                  >
                    <span className="quick-start-preview photo-preview" aria-hidden="true">
                      <i />
                    </span>
                    <span>
                      <strong>Photo label</strong>
                      <small>Choose a photo from this device</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="quick-start-option"
                    onClick={() => startQuickLabel("qr")}
                  >
                    <span className="quick-start-preview qr-preview" aria-hidden="true" />
                    <span>
                      <strong>QR label</strong>
                      <small>Start with a scannable code</small>
                    </span>
                  </button>
                </div>
                <input
                  ref={quickStartPhotoInputRef}
                  className="sr-only"
                  type="file"
                  accept="image/*"
                  tabIndex={-1}
                  onChange={handlePhotoUpload}
                />
              </section>
            ) : null}
            <LabelCanvas
              ref={canvasRef}
              widthMm={designDimensions.widthMm}
              heightMm={designDimensions.heightMm}
              document={document}
              onDocumentChange={setDocument}
              selection={selection}
              onSelectionChange={setSelection}
              graffitiBrush={graffitiBrush}
              graffitiLayerId={graffitiLayer?.id ?? null}
              onGraffitiGesture={addGraffitiGesture}
            />
          </div>
        </section>

        <aside className="panel print-panel">
          <PanelSection title="Thermal output">
            <label>
              Darkness
              <div className="range-value">
                <input
                  type="range"
                  min="1"
                  max="15"
                  value={density}
                  onChange={(event) => setDensity(Number(event.target.value))}
                />
                <span>{density}</span>
              </div>
            </label>
            <label>
              Black threshold
              <div className="range-value">
                <input
                  type="range"
                  min="40"
                  max="230"
                  value={threshold}
                  onChange={(event) => setThreshold(Number(event.target.value))}
                />
                <span>{threshold}</span>
              </div>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={dither}
                onChange={(event) => setDither(event.target.checked)}
              />
              Photo dithering
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={invert}
                onChange={(event) => setInvert(event.target.checked)}
              />
              Invert black and white
            </label>
            <button className="button preview-button" onClick={handleThermalPreview}>
              Thermal preview
            </button>
          </PanelSection>

          <PanelSection title="Print">
            <label>
              Copies
              <input
                type="number"
                min="1"
                max="99"
                value={copies}
                onChange={(event) => setCopies(Math.max(1, Number(event.target.value)))}
              />
            </label>
            <button
              className="button print-button"
              onClick={handlePrint}
              disabled={!connection || isPrinting}
            >
              {isPrinting ? (
                <>
                  <span className="print-ascii" aria-hidden="true">
                    {PRINT_ANIMATION_FRAMES[printAnimationFrame]}
                  </span>
                  <span className="sr-only">Sending label to the printer</span>
                </>
              ) : (
                "Print label"
              )}
            </button>
            <p className="privacy-note">
              Photos stay in this browser. Print data travels directly to the printer over
              Bluetooth.
            </p>
          </PanelSection>

          {notice ? <div className={`notice ${notice.kind}`}>{notice.message}</div> : null}
        </aside>
      </div>
    </main>
  );
}

export default App;
