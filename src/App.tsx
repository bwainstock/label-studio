import {
  ChangeEvent,
  useEffect,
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
import PhotoBooth, { ModeChooser } from "./PhotoBoothMode";
import {
  getViewportOrientation,
  isIpadDevice,
  needsBluefy,
} from "./browserSupport";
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
  placePhotoInBounds,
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
  createPhotoBoothSticker,
  isFrameSticker,
  PHOTO_BOOTH_DEFAULT_PRESET_ID,
  replacePhotoBoothFrame,
  resizePhotoBoothDocument,
  selectedPhotoBoothFrameId,
  type PhotoBoothStep,
} from "./photoBooth";
import {
  createThermalPreviewCanvas,
  discoverPrinter,
  isWebBluetoothSupported,
  printCanvas,
  PrinterConnection,
} from "./printer";
import {
  getPrintWorkflowState,
  printProgressPercent,
} from "./printWorkflow";
import { getSticker } from "./stickerCatalog";
import {
  STICKER_PACK_CATALOG,
  stickerPackAssetSource,
  stickerPackStickerId,
  type StickerPackAsset,
} from "./stickerPackCatalog";
import {
  isThemeId,
  readStoredTheme,
  storeTheme,
  THEMES,
  type ThemeId,
} from "./theme";
import { useHistoryState } from "./useHistoryState";

type Notice = { kind: "success" | "error" | "info"; message: string } | null;
type AppMode = "choose" | "editor" | "photo-booth";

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

type ToolId = "photo" | "text" | "qr" | "graffiti" | "stickers";

const TOOLS: Array<{ id: ToolId; label: string }> = [
  { id: "photo", label: "Photo" },
  { id: "text", label: "Text" },
  { id: "qr", label: "QR" },
  { id: "graffiti", label: "Graffiti" },
  { id: "stickers", label: "Stickers" },
];

function ToolIcon({ tool }: { tool: ToolId }) {
  if (tool === "photo") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="9" cy="10" r="2" />
        <path d="m5 17 4-4 3 3 3-4 4 5" />
      </svg>
    );
  }
  if (tool === "text") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 6h14M12 6v13M8 19h8" />
      </svg>
    );
  }
  if (tool === "qr") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2M16 16h4" />
      </svg>
    );
  }
  if (tool === "graffiti") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
        <path d="m13.5 8 3 3M5.5 16.5l2 2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 14.4 8l5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9L9.6 8 12 3Z" />
    </svg>
  );
}

type MobileTool = "setup" | "add" | "layers" | null;

const MOBILE_TOOL_LABELS: Record<Exclude<MobileTool, null>, string> = {
  setup: "Label setup",
  add: "Add to label",
  layers: "Arrange layers",
};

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
    resetState: resetDocument,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useHistoryState(initialDocument);

  const [theme, setTheme] = useState<ThemeId>(() =>
    readStoredTheme(localStorage),
  );
  const [presetId, setPresetId] = useState("4x6");
  const [orientation, setOrientation] = useState<Orientation>("portrait");
  const [appMode, setAppMode] = useState<AppMode>("choose");
  const [photoBoothStep, setPhotoBoothStep] =
    useState<PhotoBoothStep>("camera");
  const [showQuickStart, setShowQuickStart] = useState(true);
  const [selection, setSelection] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ToolId>("text");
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
  const [thermalPreview, setThermalPreview] = useState<{
    url: string;
    width: number;
    height: number;
  } | null>(null);
  const [printWorkflowOpen, setPrintWorkflowOpen] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [connection, setConnection] = useState<PrinterConnection | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printProgress, setPrintProgress] = useState(0);
  const [printAnimationFrame, setPrintAnimationFrame] = useState(0);
  const [copies, setCopies] = useState(1);
  const [density, setDensity] = useState(8);
  const [threshold, setThreshold] = useState(150);
  const [dither, setDither] = useState(true);
  const [invert, setInvert] = useState(false);
  const [mobileTool, setMobileTool] = useState<MobileTool>(null);
  const mobileSheetHeadingRef = useRef<HTMLHeadingElement>(null);
  const mobileToolTriggerRef = useRef<HTMLButtonElement>(null);
  const printTriggerRef = useRef<HTMLButtonElement>(null);
  const printWorkflowHeadingRef = useRef<HTMLHeadingElement>(null);

  const browserIdentity = {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
  };
  const ipadDevice = isIpadDevice(browserIdentity);
  const iosNeedsBluefy = needsBluefy(
    browserIdentity,
    isWebBluetoothSupported(),
  );
  const [showBluefyPrompt, setShowBluefyPrompt] = useState(
    () => iosNeedsBluefy && localStorage.getItem("bluefy-prompt-dismissed") !== "true",
  );
  const modalOpen =
    (appMode === "editor" && showBluefyPrompt) ||
    printWorkflowOpen ||
    showCamera;

  useEffect(() => {
    globalThis.document.documentElement.dataset.theme = theme;
    storeTheme(localStorage, theme);
  }, [theme]);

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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () =>
        setPrintAnimationFrame(
          (current) => (current + 1) % PRINT_ANIMATION_FRAMES.length,
        ),
      140,
    );
    return () => window.clearInterval(timer);
  }, [isPrinting]);

  useEffect(() => {
    if (!modalOpen) return;
    const previousFocus =
      globalThis.document.activeElement instanceof HTMLElement
        ? globalThis.document.activeElement
        : null;
    return () => previousFocus?.focus();
  }, [modalOpen]);

  useEffect(() => {
    if (!showBluefyPrompt) return;
    function closeBluefyPrompt(event: KeyboardEvent) {
      if (event.key === "Escape") dismissBluefyPrompt();
    }
    window.addEventListener("keydown", closeBluefyPrompt);
    return () => window.removeEventListener("keydown", closeBluefyPrompt);
  }, [showBluefyPrompt]);

  useEffect(() => {
    if (!mobileTool) return;
    mobileSheetHeadingRef.current?.focus();
  }, [mobileTool]);

  useEffect(() => {
    if (!mobileTool) return;
    function closeMobileSheet(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileTool(null);
        window.requestAnimationFrame(() => mobileToolTriggerRef.current?.focus());
      }
    }
    window.addEventListener("keydown", closeMobileSheet);
    return () => window.removeEventListener("keydown", closeMobileSheet);
  }, [mobileTool]);

  useEffect(() => {
    if (appMode !== "photo-booth" || !ipadDevice) return;
    const syncOrientation = () => {
      setOrientation(
        getViewportOrientation(window.innerWidth, window.innerHeight),
      );
    };
    syncOrientation();
    window.addEventListener("resize", syncOrientation);
    return () => window.removeEventListener("resize", syncOrientation);
  }, [appMode, ipadDevice]);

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
  const previousCanvasBoundsRef = useRef({
    width: stageWidth,
    height: stageHeight,
  });
  const selectedLayer =
    document.layers.find((layer) => layer.id === selection) ?? null;
  const selectedPhotoBoothDecoration =
    selectedLayer?.kind === "sticker" && !isFrameSticker(selectedLayer);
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
  const layerCountLabel = `${document.layers.length} ${
    document.layers.length === 1 ? "layer" : "layers"
  }`;
  const selectedTheme =
    THEMES.find((candidate) => candidate.id === theme) ?? THEMES[0];

  useEffect(() => {
    if (graffitiEnabled && (!graffitiLayer || graffitiLayer.locked)) {
      setGraffitiEnabled(false);
    }
  }, [graffitiEnabled, graffitiLayer]);

  useEffect(() => {
    if (modalOpen) return;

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
  }, [modalOpen, redo, undo]);

  useEffect(() => {
    const previousBounds = previousCanvasBoundsRef.current;
    const nextBounds = { width: stageWidth, height: stageHeight };
    const dimensionsChanged =
      previousBounds.width !== nextBounds.width ||
      previousBounds.height !== nextBounds.height;
    previousCanvasBoundsRef.current = nextBounds;

    if (appMode === "photo-booth" && dimensionsChanged) {
      setDocument((current) =>
        resizePhotoBoothDocument(current, previousBounds, nextBounds),
      );
      setSelection(null);
      setThermalPreview(null);
      return;
    }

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
  }, [appMode, setDocument, stageHeight, stageWidth]);

  useEffect(() => {
    if (!selection || modalOpen) return;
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
    modalOpen,
  ]);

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
      placePhotoInBounds(
        { naturalWidth, naturalHeight },
        { width: stageWidth, height: stageHeight },
        "fill",
      ),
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

  function chooseEditorMode() {
    resetDocument(createQuickStartDocument("blank", 0, 0));
    setPresetId("4x6");
    setOrientation("portrait");
    setSelection(null);
    setShowQuickStart(true);
    setThermalPreview(null);
    setAppMode("editor");
  }

  function choosePhotoBoothMode() {
    resetDocument({ layers: [] });
    setPresetId(PHOTO_BOOTH_DEFAULT_PRESET_ID);
    setOrientation(
      ipadDevice
        ? getViewportOrientation(window.innerWidth, window.innerHeight)
        : "landscape",
    );
    setSelection(null);
    setShowQuickStart(false);
    setThermalPreview(null);
    setPhotoBoothStep("camera");
    setAppMode("photo-booth");
  }

  function handlePhotoBoothCapture(capture: CameraCapture) {
    const photo = createPhotoLayer(
      capture.src,
      capture.naturalWidth,
      capture.naturalHeight,
      placePhotoInBounds(
        {
          naturalWidth: capture.naturalWidth,
          naturalHeight: capture.naturalHeight,
        },
        { width: stageWidth, height: stageHeight },
        "fill",
      ),
    );
    photo.locked = true;
    resetDocument({ layers: [photo] });
    setSelection(null);
    setPhotoBoothStep("frame");
  }

  function choosePhotoBoothFrame(stickerId: string | null) {
    setDocument((current) =>
      replacePhotoBoothFrame(current, stickerId, stageWidth, stageHeight),
    );
    setSelection(null);
  }

  function addPhotoBoothSticker(asset: StickerPackAsset) {
    setDocument((current) => {
      const decorationCount = current.layers.filter(
        (layer) => layer.kind === "sticker" && !isFrameSticker(layer),
      ).length;
      const layer = createPhotoBoothSticker(
        asset,
        decorationCount,
        stageWidth,
        stageHeight,
      );
      const frameIndex = current.layers.findIndex(
        (candidate) =>
          candidate.kind === "sticker" && isFrameSticker(candidate),
      );
      const layers = [...current.layers];
      layers.splice(frameIndex >= 0 ? frameIndex : layers.length, 0, layer);
      setSelection(layer.id);
      return { layers };
    });
  }

  function deletePhotoBoothSelection() {
    if (!selectedPhotoBoothDecoration || !selection) return;
    setDocument((current) => removeLayer(current, selection));
    setSelection(null);
  }

  function preparePhotoBoothPrint() {
    setSelection(null);
    setPhotoBoothStep("print");
  }

  function startPhotoBoothOver() {
    resetDocument({ layers: [] });
    setSelection(null);
    setThermalPreview(null);
    setPhotoBoothStep("camera");
  }

  function reframePhoto(mode: "fit" | "fill") {
    if (!photoLayer) return;
    setDocument((current) =>
      updateLayer(current, photoLayer.id, {
        ...placePhotoInBounds(
          photoLayer,
          { width: stageWidth, height: stageHeight },
          mode,
        ),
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

  function updateThermalPreview() {
    try {
      const preview = createThermalPreviewCanvas(exportPrintCanvas(), {
        threshold,
        dither,
        invert,
      });
      setThermalPreview({
        url: preview.toDataURL("image/png"),
        width: preview.width,
        height: preview.height,
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Could not create the preview.",
      });
    }
  }

  function openPrintWorkflow(trigger?: HTMLButtonElement) {
    if (trigger) printTriggerRef.current = trigger;
    setMobileTool(null);
    setPrintWorkflowOpen(true);
    setNotice(null);
  }

  function closePrintWorkflow() {
    if (isPrinting) return;
    setPrintWorkflowOpen(false);
    setThermalPreview(null);
    window.requestAnimationFrame(() => printTriggerRef.current?.focus());
  }

  async function handlePrint(): Promise<boolean> {
    if (!connection) {
      setNotice({ kind: "error", message: "Discover and connect to a printer first." });
      return false;
    }
    setPrintProgress(0);
    setIsPrinting(true);
    setNotice({ kind: "info", message: "Preparing thermal bitmap…" });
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
        (sent, total) => {
          const progress = printProgressPercent(sent, total);
          setPrintProgress(progress);
          setNotice({
            kind: "info",
            message: `Sending label… ${progress}%`,
          });
        },
      );
      setNotice({ kind: "success", message: "Label sent to the printer." });
      return true;
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Printing failed.",
      });
      return false;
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

  const webBluetoothSupported = isWebBluetoothSupported();
  const printWorkflowState = getPrintWorkflowState({
    connectedPrinterName: connection
      ? connection.device.name ?? "PL70e-BT"
      : null,
    isConnecting,
    isPrinting,
    printProgress,
    webBluetoothSupported,
    iosNeedsBluefy,
  });

  useEffect(() => {
    if (!printWorkflowOpen) return;
    printWorkflowHeadingRef.current?.focus();
  }, [printWorkflowOpen]);

  useEffect(() => {
    if (!printWorkflowOpen) return;
    const frame = window.requestAnimationFrame(updateThermalPreview);
    return () => window.cancelAnimationFrame(frame);
  }, [dither, invert, printWorkflowOpen, threshold]);

  useEffect(() => {
    if (appMode !== "photo-booth" || photoBoothStep !== "print") return;
    const frame = window.requestAnimationFrame(updateThermalPreview);
    return () => window.cancelAnimationFrame(frame);
  }, [
    appMode,
    dither,
    document,
    invert,
    photoBoothStep,
    stageHeight,
    stageWidth,
    threshold,
  ]);

  useEffect(() => {
    if (!printWorkflowOpen || isPrinting) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closePrintWorkflow();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isPrinting, printWorkflowOpen]);

  if (appMode === "choose") {
    return (
      <ModeChooser
        onChooseEditor={chooseEditorMode}
        onChoosePhotoBooth={choosePhotoBoothMode}
        offlineLabel={offlineCacheLabel(offlineCache)}
        offlinePhase={offlineCache.phase}
      />
    );
  }

  if (appMode === "photo-booth") {
    return (
      <PhotoBooth
        step={photoBoothStep}
        document={document}
        widthMm={designDimensions.widthMm}
        heightMm={designDimensions.heightMm}
        canvasRef={canvasRef}
        selection={selection}
        selectedFrameId={selectedPhotoBoothFrameId(document)}
        selectedDecoration={Boolean(selectedPhotoBoothDecoration)}
        thermalPreview={thermalPreview}
        printState={printWorkflowState}
        printerName={connection?.device.name ?? null}
        copies={copies}
        presetId={presetId}
        orientation={orientation}
        followsDeviceOrientation={ipadDevice}
        offlineLabel={offlineCacheLabel(offlineCache)}
        offlinePhase={offlineCache.phase}
        onDocumentChange={setDocument}
        onSelectionChange={setSelection}
        onCapture={handlePhotoBoothCapture}
        onExit={() => setAppMode("choose")}
        onStepChange={setPhotoBoothStep}
        onChooseFrame={choosePhotoBoothFrame}
        onAddSticker={addPhotoBoothSticker}
        onDeleteSelected={deletePhotoBoothSelection}
        onPreparePrint={preparePhotoBoothPrint}
        onConnect={() => void handleDiscover()}
        onPrint={handlePrint}
        onCopiesChange={setCopies}
        onPresetChange={setPresetId}
        onOrientationChange={setOrientation}
        onStartOver={startPhotoBoothOver}
      />
    );
  }

  return (
    <>
      <a
        className="skip-link"
        href="#editor-workspace"
        inert={modalOpen}
        aria-hidden={modalOpen}
      >
        Skip to editor
      </a>
      <main>
      <header className="topbar" inert={modalOpen} aria-hidden={modalOpen}>
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <div>
            <h1>Nelko Label Studio</h1>
            <p className="eyebrow">PL70e-BT · 203 dpi direct thermal</p>
          </div>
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
          <button
            ref={printTriggerRef}
            className="button topbar-print-button"
            onClick={(event) => openPrintWorkflow(event.currentTarget)}
          >
            <span>{connection ? "Print" : "Preview"}</span>
            <span className="topbar-print-status">
              <span className={`status-dot ${connection ? "connected" : ""}`} />
              {connection ? connection.device.name ?? "PL70e-BT" : "No printer needed"}
            </span>
          </button>
        </div>
      </header>

      {iosNeedsBluefy ? (
        <div
          className="browser-warning ios-warning"
          inert={modalOpen}
          aria-hidden={modalOpen}
        >
          Printing on iPhone requires{" "}
          <a href={BLUEFY_APP_STORE_URL} target="_blank" rel="noreferrer">
            Bluefy Web BLE Browser
          </a>
          . Install it, then open this site inside Bluefy.
        </div>
      ) : !webBluetoothSupported ? (
        <div
          className="browser-warning"
          inert={modalOpen}
          aria-hidden={modalOpen}
        >
          Web Bluetooth is unavailable in this browser. Open this page in Chrome or Edge.
        </div>
      ) : null}

      {showBluefyPrompt ? (
        <div className="modal-backdrop">
          <section
            className="bluefy-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bluefy-modal-title"
          >
            <p className="section-label">iPhone Bluetooth setup</p>
            <h2 id="bluefy-modal-title">Install Bluefy to print</h2>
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
              <button
                className="button quiet"
                onClick={dismissBluefyPrompt}
                autoFocus
              >
                Not now
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {printWorkflowOpen ? (
        <div className="modal-backdrop print-workflow-backdrop">
          <section
            id="print-workflow-dialog"
            className="print-workflow"
            role="dialog"
            aria-modal="true"
            aria-labelledby="print-workflow-title"
          >
            <div className="print-workflow-heading">
              <div>
                <p className="section-label">Print workflow</p>
                <h2 id="print-workflow-title" ref={printWorkflowHeadingRef} tabIndex={-1}>
                  Ready the label
                </h2>
              </div>
              <button
                className="button quiet"
                onClick={closePrintWorkflow}
                disabled={isPrinting}
              >
                Close
              </button>
            </div>

            <div className="print-workflow-preview">
              <div className="print-preview-heading">
                <div>
                  <h3>Thermal preview</h3>
                  <p>Exact black-and-white bitmap sent to the printer.</p>
                </div>
                <button className="button quiet compact" onClick={updateThermalPreview}>
                  Refresh
                </button>
              </div>
              <div className="thermal-preview-image">
                {thermalPreview ? (
                  <img
                    src={thermalPreview.url}
                    alt="Black and white thermal print preview"
                    width={thermalPreview.width}
                    height={thermalPreview.height}
                  />
                ) : (
                  <p>Preparing preview…</p>
                )}
              </div>
            </div>

            <div className="print-workflow-controls">
              <div className={`print-readiness ${printWorkflowState.kind}`} aria-live="polite">
                <span className="print-readiness-dot" aria-hidden="true" />
                <div>
                  <h3>{printWorkflowState.title}</h3>
                  <p>{printWorkflowState.detail}</p>
                </div>
              </div>

              {printWorkflowState.action === "install-bluefy" ? (
                <a
                  className="button primary print-next-action"
                  href={BLUEFY_APP_STORE_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  Install Bluefy
                </a>
              ) : printWorkflowState.action === "change-browser" ? (
                <p className="print-blocked-action">
                  Next: copy this page address and open it in Chrome or Edge.
                </p>
              ) : (
                <button
                  className="button print-next-action"
                  onClick={handleDiscover}
                  disabled={isConnecting || isPrinting}
                >
                  {isConnecting
                    ? "Waiting for Bluetooth…"
                    : connection
                      ? "Change printer"
                      : "Connect printer"}
                </button>
              )}

              <div className="print-settings">
                <div className="print-settings-heading">
                  <h3>Print settings</h3>
                  <span>{preset.name} · {orientation}</span>
                </div>
                <label>
                  Darkness
                  <div className="range-value">
                    <input
                      name="print-density"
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
                      name="black-threshold"
                      type="range"
                      min="40"
                      max="230"
                      value={threshold}
                      onChange={(event) => setThreshold(Number(event.target.value))}
                    />
                    <span>{threshold}</span>
                  </div>
                </label>
                <div className="print-checks">
                  <label className="check-row">
                    <input
                      name="photo-dithering"
                      type="checkbox"
                      checked={dither}
                      onChange={(event) => setDither(event.target.checked)}
                    />
                    Photo dithering
                  </label>
                  <label className="check-row">
                    <input
                      name="invert-output"
                      type="checkbox"
                      checked={invert}
                      onChange={(event) => setInvert(event.target.checked)}
                    />
                    Invert
                  </label>
                </div>
                <label>
                  Copies
                  <input
                    name="copies"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="99"
                    value={copies}
                    onChange={(event) => {
                      const nextCopies = Number(event.target.value);
                      setCopies(
                        Number.isFinite(nextCopies)
                          ? Math.min(99, Math.max(1, nextCopies))
                          : 1,
                      );
                    }}
                  />
                </label>
              </div>

              {notice ? (
                <div
                  className={`notice ${notice.kind}`}
                  role={notice.kind === "error" ? "alert" : "status"}
                  aria-live="polite"
                >
                  {notice.message}
                </div>
              ) : null}

              <button
                className="button print-button"
                onClick={handlePrint}
                disabled={printWorkflowState.action !== "print"}
                aria-describedby={
                  printWorkflowState.action === "print" ? undefined : "print-disabled-help"
                }
              >
                {isPrinting ? (
                  <>
                    <span className="print-ascii" aria-hidden="true">
                      {PRINT_ANIMATION_FRAMES[printAnimationFrame]}
                    </span>
                    <span className="sr-only">Sending label to the printer</span>
                  </>
                ) : (
                  `Print ${copies === 1 ? "label" : `${copies} copies`}`
                )}
              </button>
              {printWorkflowState.action !== "print" ? (
                <p id="print-disabled-help" className="print-disabled-help">
                  The preview works without a printer. Complete the action above only to enable
                  printing.
                </p>
              ) : null}
              <p className="privacy-note">
                Photos stay in this browser. Print data travels directly to the printer over
                Bluetooth.
              </p>
            </div>
          </section>
        </div>
      ) : null}

      {showCamera ? (
        <CameraCaptureModal
          onCapture={handleCameraCapture}
          onClose={() => setShowCamera(false)}
        />
      ) : null}

      <div
        id="editor-workspace"
        className={`workspace ${mobileTool ? "mobile-tool-open" : ""}`}
        tabIndex={-1}
        inert={modalOpen}
        aria-hidden={modalOpen}
      >
        <aside
          id="mobile-edit-sheet"
          className={`panel controls-panel ${
            mobileTool === "setup" || mobileTool === "add" ? "mobile-sheet-open" : ""
          }`}
          data-active-tool={mobileTool === "setup" || mobileTool === "add" ? mobileTool : undefined}
          aria-label="Editing tools"
        >
          <div className="mobile-sheet-heading">
            <div>
              <p className="section-label">Editing tools</p>
              <h2
                ref={mobileTool === "setup" || mobileTool === "add" ? mobileSheetHeadingRef : undefined}
                tabIndex={-1}
              >
                {mobileTool === "setup" || mobileTool === "add"
                  ? MOBILE_TOOL_LABELS[mobileTool]
                  : "Editing tools"}
              </h2>
            </div>
            <button
              type="button"
              className="mobile-sheet-close"
              aria-label="Close editing tools"
              onClick={() => {
                setMobileTool(null);
                window.requestAnimationFrame(() => mobileToolTriggerRef.current?.focus());
              }}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <section className="document-controls">
            <div className="section-heading-row">
              <div>
                <p className="section-label">Label setup</p>
                <h2>Document</h2>
              </div>
              <span className="layer-count">{layerCountLabel}</span>
            </div>
            <label>
              Theme
              <select
                name="editor-theme"
                autoComplete="off"
                value={theme}
                onChange={(event) => {
                  if (isThemeId(event.target.value)) {
                    setTheme(event.target.value);
                  }
                }}
              >
                {THEMES.map((option) => (
                  <option value={option.id} key={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="help-text">{selectedTheme.description}</p>
            <label>
              Standard size
              <select
                name="label-size"
                autoComplete="off"
                value={presetId}
                onChange={(event) => setPresetId(event.target.value)}
              >
                {LABEL_PRESETS.map((option) => (
                  <option value={option.id} key={option.id}>
                    {option.name} · {option.note}
                  </option>
                ))}
              </select>
            </label>
            <div className="segmented" role="group" aria-label="Label orientation">
              <button
                type="button"
                className={orientation === "portrait" ? "active" : ""}
                aria-pressed={orientation === "portrait"}
                onClick={() => setOrientation("portrait")}
              >
                Portrait
              </button>
              <button
                type="button"
                className={orientation === "landscape" ? "active" : ""}
                aria-pressed={orientation === "landscape"}
                onClick={() => setOrientation("landscape")}
              >
                Landscape
              </button>
            </div>
            <p className="dimension-readout">
              {designDimensions.widthMm.toFixed(1)} × {designDimensions.heightMm.toFixed(1)} mm
            </p>
            <div className="history-row">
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
          </section>

          <section className="tool-editor">
            <div className="tool-editor-heading">
              <p className="section-label">Add to label</p>
              <h2>{TOOLS.find((tool) => tool.id === activeTool)?.label}</h2>
            </div>
            <div className="tool-tabs" role="tablist" aria-label="Editor tools">
              {TOOLS.map((tool) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTool === tool.id}
                  className={activeTool === tool.id ? "active" : ""}
                  onClick={() => setActiveTool(tool.id)}
                  key={tool.id}
                >
                  <ToolIcon tool={tool.id} />
                  <span>{tool.label}</span>
                </button>
              ))}
            </div>

            <div className="tool-content" role="tabpanel">
              {activeTool === "photo" ? (
                <>
                  <div className="photo-source-grid">
                    <label className="upload-button">
                      Upload photo
                      <input
                        type="file"
                        name="photo"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                      />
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
                  <p className="help-text">One photo fills the label background. Drag or resize it on the canvas.</p>
                </>
              ) : null}

              {activeTool === "text" ? (
                <>
                  <div className="inline-input">
                    <input
                      name="new-text"
                      autoComplete="off"
                      value={newText}
                      onChange={(event) => setNewText(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") addText();
                      }}
                      placeholder="Add label text…"
                      aria-label="New text"
                    />
                    <button className="button primary compact" onClick={addText}>
                      Add text
                    </button>
                  </div>
                  <p className="help-text">Select text on the canvas to change its wording and size in the inspector.</p>
                </>
              ) : null}

              {activeTool === "qr" ? (
                <>
                  <label>
                    Link or text
                    <textarea
                      name="qr-value"
                      autoComplete="off"
                      value={qrValue}
                      rows={3}
                      onChange={(event) => setQrValue(event.target.value)}
                    />
                  </label>
                  <button className="button primary full-button" onClick={addQr}>
                    Add QR code
                  </button>
                  <p className="help-text">QR codes print in hard black and white with a scan-safe quiet zone.</p>
                </>
              ) : null}

              {activeTool === "graffiti" ? (
                <>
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
                        name="graffiti-width"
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
                        name="spray-pattern"
                        autoComplete="off"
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
                </>
              ) : null}

              {activeTool === "stickers" ? (
                <>
                  <label>
                    Library
                    <select
                      name="sticker-library"
                      autoComplete="off"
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
                          name="sticker-category"
                          autoComplete="off"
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
                              width={asset.width}
                              height={asset.height}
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
                </>
              ) : null}
            </div>
          </section>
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
                  name="quick-start-photo"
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

        <aside
          id="mobile-inspector-sheet"
          className={`panel inspector-panel ${
            mobileTool === "layers" ? "mobile-sheet-open" : ""
          }`}
          data-active-tool={mobileTool === "layers" ? mobileTool : undefined}
          aria-label="Inspector and layer tools"
        >
          <div className="mobile-sheet-heading">
            <div>
              <p className="section-label">Editing tools</p>
              <h2
                ref={mobileTool === "layers" ? mobileSheetHeadingRef : undefined}
                tabIndex={-1}
              >
                {mobileTool === "layers" ? MOBILE_TOOL_LABELS[mobileTool] : "Editing tools"}
              </h2>
            </div>
            <button
              type="button"
              className="mobile-sheet-close"
              aria-label="Close tools"
              onClick={() => {
                setMobileTool(null);
                window.requestAnimationFrame(() => mobileToolTriggerRef.current?.focus());
              }}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <section className="inspector-section selected-inspector">
            <div className="section-heading-row">
              <div>
                <p className="section-label">Inspector</p>
                <h2>{selectedLayer ? layerName(selectedLayer) : "Nothing selected"}</h2>
              </div>
              {selectedLayer ? (
                <span className="layer-kind">{selectedLayer.kind}</span>
              ) : null}
            </div>

            {selectedLayer ? (
              <>
                <div className="context-controls">
                  {selectedLayer.kind === "text" ? (
                    <>
                      <label>
                        Text
                        <textarea
                          name="selected-text"
                          autoComplete="off"
                          value={selectedLayer.text}
                          rows={3}
                          onChange={(event) => updateSelectedLayer({ text: event.target.value })}
                        />
                      </label>
                      <label>
                        Font size
                        <div className="range-value">
                          <input
                            name="font-size"
                            type="range"
                            min="10"
                            max="96"
                            value={selectedLayer.fontSize}
                            onChange={(event) =>
                              updateSelectedLayer({ fontSize: Number(event.target.value) })
                            }
                          />
                          <span>{selectedLayer.fontSize}</span>
                        </div>
                      </label>
                    </>
                  ) : null}

                  {selectedLayer.kind === "qr" ? (
                    <label>
                      QR value
                      <textarea
                        name="selected-qr-value"
                        autoComplete="off"
                        value={selectedLayer.value}
                        rows={3}
                        onChange={(event) => updateSelectedLayer({ value: event.target.value })}
                      />
                    </label>
                  ) : null}

                  {selectedLayer.kind === "photo" ? (
                    <>
                      <p className="help-text">Reframe the selected photo without changing the label size.</p>
                      <div className="button-row">
                        <button className="button quiet" onClick={() => reframePhoto("fill")}>
                          Fill / crop
                        </button>
                        <button className="button quiet" onClick={() => reframePhoto("fit")}>
                          Fit
                        </button>
                      </div>
                    </>
                  ) : null}

                  {selectedLayer.kind === "graffiti" ? (
                    <p className="inspector-stat">
                      {selectedLayer.gestures.length} completed{" "}
                      {selectedLayer.gestures.length === 1 ? "mark" : "marks"}
                    </p>
                  ) : null}

                  {selectedLayer.kind === "sticker" ? (
                    <p className="help-text">Resize, rotate, and position this sticker directly on the canvas.</p>
                  ) : null}
                </div>

                <div className="layer-tool-grid">
                  <button
                    className="button quiet shortcut-button"
                    onClick={duplicateSelection}
                    aria-keyshortcuts="Meta+D Control+D"
                  >
                    <span>Duplicate</span>
                    <kbd>⌘D</kbd>
                  </button>
                  <button
                    className="button quiet shortcut-button"
                    onClick={() =>
                      updateSelectedLayer({ locked: !selectedLayer.locked })
                    }
                    aria-keyshortcuts="Meta+Shift+L Control+Shift+L"
                  >
                    <span>{selectedLayer.locked ? "Unlock" : "Lock"}</span>
                    <kbd>⌘⇧L</kbd>
                  </button>
                  <button
                    className="button quiet shortcut-button"
                    onClick={() => moveSelection("forward")}
                    aria-keyshortcuts="Meta+] Control+]"
                  >
                    <span>Forward</span>
                    <kbd>⌘]</kbd>
                  </button>
                  <button
                    className="button quiet shortcut-button"
                    onClick={() => moveSelection("backward")}
                    aria-keyshortcuts="Meta+[ Control+["
                  >
                    <span>Backward</span>
                    <kbd>⌘[</kbd>
                  </button>
                  <button
                    className="button quiet shortcut-button"
                    onClick={() => canvasRef.current?.centerSelection("horizontal")}
                    aria-keyshortcuts="Alt+H"
                  >
                    <span>Center H</span>
                    <kbd>⌥H</kbd>
                  </button>
                  <button
                    className="button quiet shortcut-button"
                    onClick={() => canvasRef.current?.centerSelection("vertical")}
                    aria-keyshortcuts="Alt+V"
                  >
                    <span>Center V</span>
                    <kbd>⌥V</kbd>
                  </button>
                </div>
                <button
                  className="button danger quiet shortcut-button delete-layer-button"
                  onClick={deleteSelection}
                  aria-keyshortcuts="Backspace Delete"
                >
                  <span>Delete layer</span>
                  <kbd>⌫</kbd>
                </button>
              </>
            ) : (
              <div className="inspector-empty">
                <span aria-hidden="true">↖</span>
                <p>Select a layer on the canvas or in the layer list to edit it here.</p>
              </div>
            )}
          </section>

          <section className="inspector-section stack-section">
            <div className="section-heading-row">
              <div>
                <p className="section-label">Stack</p>
                <h2>Layers</h2>
              </div>
              <span className="layer-count">Top first</span>
            </div>
            <div className="layer-list">
              {[...document.layers].reverse().map((layer) => (
                <div
                  className={`layer-row ${selection === layer.id ? "selected" : ""}`}
                  key={layer.id}
                >
                  <button
                    className="layer-name"
                    aria-pressed={selection === layer.id}
                    onClick={() => setSelection(layer.id)}
                  >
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
          </section>

        </aside>
      </div>

      <nav
        className="mobile-toolbar"
        aria-label="Label editing tools"
        inert={modalOpen}
        aria-hidden={modalOpen}
      >
        <button
          type="button"
          className={!mobileTool ? "active" : ""}
          aria-pressed={!mobileTool}
          onClick={() => setMobileTool(null)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 8V5h3M16 5h3v3M19 16v3h-3M8 19H5v-3" />
            <rect x="7.5" y="8.5" width="9" height="7" rx="1" />
          </svg>
          <span>Canvas</span>
        </button>
        <button
          type="button"
          className={mobileTool === "setup" ? "active" : ""}
          aria-pressed={mobileTool === "setup"}
          aria-controls="mobile-edit-sheet"
          aria-expanded={mobileTool === "setup"}
          onClick={(event) => {
            mobileToolTriggerRef.current = event.currentTarget;
            setMobileTool("setup");
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
          </svg>
          <span>Setup</span>
        </button>
        <button
          type="button"
          className={mobileTool === "add" ? "active" : ""}
          aria-pressed={mobileTool === "add"}
          aria-controls="mobile-edit-sheet"
          aria-expanded={mobileTool === "add"}
          onClick={(event) => {
            mobileToolTriggerRef.current = event.currentTarget;
            setMobileTool("add");
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Add</span>
        </button>
        <button
          type="button"
          className={mobileTool === "layers" ? "active" : ""}
          aria-pressed={mobileTool === "layers"}
          aria-controls="mobile-inspector-sheet"
          aria-expanded={mobileTool === "layers"}
          onClick={(event) => {
            mobileToolTriggerRef.current = event.currentTarget;
            setMobileTool("layers");
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m12 4 8 4-8 4-8-4 8-4Z" />
            <path d="m4 12 8 4 8-4M4 16l8 4 8-4" />
          </svg>
          <span>Layers</span>
        </button>
        <button
          type="button"
          className={printWorkflowOpen ? "active" : ""}
          aria-pressed={printWorkflowOpen}
          aria-controls="print-workflow-dialog"
          aria-expanded={printWorkflowOpen}
          onClick={(event) => {
            mobileToolTriggerRef.current = event.currentTarget;
            openPrintWorkflow(event.currentTarget);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
            <path d="M7 14h10v6H7z" />
          </svg>
          <span>{connection ? "Print" : "Preview"}</span>
        </button>
      </nav>
      </main>
    </>
  );
}

export default App;
