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
import { needsBluefy } from "./browserSupport";
import {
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
  getDesignDimensions,
  LABEL_PRESETS,
  Orientation,
} from "./labelPresets";
import {
  loadNelkoMaterialCatalog,
  nelkoMaterialSource,
  nelkoStickerId,
  type NelkoMaterial,
  type NelkoMaterialCatalog,
  type NelkoMaterialCategory,
} from "./nelkoMaterialCatalog";
import {
  startOfflineCache,
  subscribeOfflineCache,
  type OfflineCacheState,
} from "./offlineCache";
import {
  createThermalPreviewCanvas,
  discoverPrinter,
  isWebBluetoothSupported,
  printCanvas,
  PrinterConnection,
} from "./printer";
import {
  getSticker,
  STICKER_CATEGORIES,
  STICKERS,
  StickerCategory,
} from "./stickerCatalog";
import {
  STICKER_PACK_CATALOG,
  stickerPackAssetSource,
  stickerPackStickerId,
} from "./stickerPackCatalog";
import { useHistoryState } from "./useHistoryState";

type Notice = { kind: "success" | "error" | "info"; message: string } | null;
type StickerLibrary = "original" | "nelko" | `pack:${string}`;

const BLUEFY_APP_STORE_URL =
  "https://apps.apple.com/us/app/bluefy-web-ble-browser/id1492822055";
const STICKERS_PER_PAGE = 24;
const STICKER_PACK_LIBRARY_PREFIX = "pack:";

function originalStickerCount(category: StickerCategory): number {
  return STICKERS.filter((sticker) => sticker.category === category).length;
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
  const initialDocument = useMemo<EditorDocument>(() => {
    const text = createTextLayer("Hello from Mac");
    text.x = 28;
    text.y = 28;
    return { layers: [text] };
  }, []);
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
  const [selection, setSelection] = useState<string | null>(null);
  const [newText, setNewText] = useState("");
  const [qrValue, setQrValue] = useState("https://printer.b4rry.net");
  const [stickerCategory, setStickerCategory] =
    useState<StickerCategory>("packaging");
  const [stickerLibrary, setStickerLibrary] =
    useState<StickerLibrary>("original");
  const [stickerPackCategoryId, setStickerPackCategoryId] = useState("");
  const [stickerPackPage, setStickerPackPage] = useState(0);
  const [nelkoCatalog, setNelkoCatalog] =
    useState<NelkoMaterialCatalog | null>(null);
  const [nelkoCatalogError, setNelkoCatalogError] = useState<string | null>(null);
  const [nelkoGroupId, setNelkoGroupId] = useState("");
  const [nelkoCategoryId, setNelkoCategoryId] = useState("");
  const [nelkoPage, setNelkoPage] = useState(0);
  const [offlineCache, setOfflineCache] = useState<OfflineCacheState>({
    phase: "preparing",
    completed: 0,
    total: 0,
  });
  const [thermalPreviewUrl, setThermalPreviewUrl] = useState<string | null>(null);
  const [connection, setConnection] = useState<PrinterConnection | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printProgress, setPrintProgress] = useState(0);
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
    if (stickerLibrary !== "nelko" || nelkoCatalog || nelkoCatalogError) return;

    let active = true;
    loadNelkoMaterialCatalog()
      .then((catalog) => {
        if (active) setNelkoCatalog(catalog);
      })
      .catch((error) => {
        if (!active) return;
        setNelkoCatalogError(
          error instanceof Error ? error.message : "Could not load Nelko materials.",
        );
      });
    return () => {
      active = false;
    };
  }, [stickerLibrary, nelkoCatalog, nelkoCatalogError]);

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
  const selectedStickerPackId = stickerLibrary.startsWith(
    STICKER_PACK_LIBRARY_PREFIX,
  )
    ? stickerLibrary.slice(STICKER_PACK_LIBRARY_PREFIX.length)
    : null;
  const selectedStickerPack = selectedStickerPackId
    ? STICKER_PACK_CATALOG.packs.find(
        (pack) => pack.id === selectedStickerPackId,
      )
    : undefined;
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
  const nelkoMaterialsById = useMemo(
    () =>
      new Map(
        (nelkoCatalog?.materials ?? []).map((material) => [material.id, material]),
      ),
    [nelkoCatalog],
  );
  const nelkoCategoryGroups = useMemo(() => {
    const groups = new Map<
      number,
      { id: number; name: string; categories: NelkoMaterialCategory[] }
    >();
    for (const category of nelkoCatalog?.categories ?? []) {
      const group = groups.get(category.groupId) ?? {
        id: category.groupId,
        name: category.groupName,
        categories: [],
      };
      group.categories.push(category);
      groups.set(category.groupId, group);
    }
    return [...groups.values()];
  }, [nelkoCatalog]);
  const activeNelkoGroup =
    nelkoCategoryGroups.find(
      (group) => String(group.id) === nelkoGroupId,
    ) ?? nelkoCategoryGroups[0];
  const activeNelkoCategory =
    activeNelkoGroup?.categories.find(
      (category) => String(category.id) === nelkoCategoryId,
    ) ?? activeNelkoGroup?.categories[0];
  const selectedNelkoMaterials = useMemo(() => {
    if (!activeNelkoCategory) return [];
    return activeNelkoCategory.materialIds
      .map((id) => nelkoMaterialsById.get(id))
      .filter((material): material is NelkoMaterial => Boolean(material));
  }, [activeNelkoCategory, nelkoMaterialsById]);
  const nelkoPageCount = Math.max(
    1,
    Math.ceil(selectedNelkoMaterials.length / STICKERS_PER_PAGE),
  );
  const safeNelkoPage = Math.min(nelkoPage, nelkoPageCount - 1);
  const visibleNelkoMaterials = selectedNelkoMaterials.slice(
    safeNelkoPage * STICKERS_PER_PAGE,
    (safeNelkoPage + 1) * STICKERS_PER_PAGE,
  );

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
      const photo = createPhotoLayer(
        src,
        image.naturalWidth,
        image.naturalHeight,
        placePhoto(image, "fill"),
      );
      setDocument((current) => ({
        layers: [
          photo,
          ...current.layers.filter((layer) => layer.kind !== "photo"),
        ],
      }));
      setSelection(photo.id);
      setNotice({ kind: "info", message: "Drag or resize the photo to crop it inside the label." });
    };
    image.onerror = () => {
      URL.revokeObjectURL(src);
      setNotice({ kind: "error", message: "That image could not be opened." });
    };
    image.src = src;
    event.target.value = "";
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
    setSelection(layer.id);
    setNewText("");
  }

  function addQr() {
    const layer = createQrLayer(qrValue.trim() || " ");
    layer.x = (stageWidth - layer.width) / 2;
    layer.y = (stageHeight - layer.height) / 2;
    setDocument((current) => ({ layers: [...current.layers, layer] }));
    setSelection(layer.id);
  }

  function addSticker(stickerId: string) {
    const sticker = getSticker(stickerId);
    const layer = createStickerLayer(
      stickerId,
      sticker
        ? { width: sticker.naturalWidth, height: sticker.naturalHeight }
        : undefined,
    );
    layer.x = (stageWidth - layer.width) / 2;
    layer.y = (stageHeight - layer.height) / 2;
    setDocument((current) => ({ layers: [...current.layers, layer] }));
    setSelection(layer.id);
  }

  function updateSelectedLayer(patch: Partial<EditorLayer>) {
    if (!selection) return;
    setDocument((current) => updateLayer(current, selection, patch));
  }

  function deleteSelection() {
    if (!selection) return;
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
    setPrintProgress(0);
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
        (sent, total) => setPrintProgress(Math.round((sent / total) * 100)),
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
              <button className="button quiet" onClick={undo} disabled={!canUndo}>
                Undo
              </button>
              <button className="button quiet" onClick={redo} disabled={!canRedo}>
                Redo
              </button>
            </div>
          </PanelSection>

          <PanelSection title="Photo">
            <label className="upload-button">
              Upload photo
              <input type="file" accept="image/*" onChange={handlePhotoUpload} />
            </label>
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

          <PanelSection title="Stickers">
            <label>
              Library
              <select
                value={stickerLibrary}
                onChange={(event) => {
                  setStickerLibrary(event.target.value as StickerLibrary);
                  setStickerPackCategoryId("");
                  setStickerPackPage(0);
                  setNelkoPage(0);
                }}
              >
                <option value="original">Label Studio originals</option>
                {STICKER_PACK_CATALOG.packs.map((pack) => (
                  <option
                    value={`${STICKER_PACK_LIBRARY_PREFIX}${pack.id}`}
                    key={pack.id}
                  >
                    {pack.name} ({stickerPackAssetCount(pack.id)})
                  </option>
                ))}
                <option value="nelko">
                  Nelko materials{nelkoCatalog ? ` (${nelkoCatalog.count})` : ""}
                </option>
              </select>
            </label>
            {stickerLibrary === "original" ? (
              <>
                <label>
                  Category
                  <select
                    value={stickerCategory}
                    onChange={(event) =>
                      setStickerCategory(event.target.value as StickerCategory)
                    }
                  >
                    {STICKER_CATEGORIES.map((category) => (
                      <option value={category.id} key={category.id}>
                        {category.name} ({originalStickerCount(category.id)})
                      </option>
                    ))}
                  </select>
                </label>
                <div className="sticker-grid">
                  {STICKERS.filter(
                    (sticker) => sticker.category === stickerCategory,
                  ).map((sticker) => (
                    <button
                      key={sticker.id}
                      title={sticker.name}
                      onClick={() => addSticker(sticker.id)}
                    >
                      <span dangerouslySetInnerHTML={{ __html: sticker.svg }} />
                      <small>{sticker.name}</small>
                    </button>
                  ))}
                </div>
              </>
            ) : selectedStickerPack && activeStickerPackCategory ? (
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
            ) : nelkoCatalogError ? (
              <p className="catalog-status error">{nelkoCatalogError}</p>
            ) : !nelkoCatalog ? (
              <p className="catalog-status">Loading Nelko materials...</p>
            ) : (
              <>
                <label>
                  Collection
                  <select
                    value={activeNelkoGroup ? String(activeNelkoGroup.id) : ""}
                    onChange={(event) => {
                      const nextGroup = nelkoCategoryGroups.find(
                        (group) => String(group.id) === event.target.value,
                      );
                      setNelkoGroupId(event.target.value);
                      setNelkoCategoryId(
                        nextGroup?.categories[0]
                          ? String(nextGroup.categories[0].id)
                          : "",
                      );
                      setNelkoPage(0);
                    }}
                  >
                    {nelkoCategoryGroups.map((group) => (
                      <option value={group.id} key={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Category
                  <select
                    value={
                      activeNelkoCategory ? String(activeNelkoCategory.id) : ""
                    }
                    onChange={(event) => {
                      setNelkoCategoryId(event.target.value);
                      setNelkoPage(0);
                    }}
                  >
                    {(activeNelkoGroup?.categories ?? []).map((category) => (
                      <option value={category.id} key={category.id}>
                        {category.name} ({category.materialIds.length})
                      </option>
                    ))}
                  </select>
                </label>
                <div className="sticker-grid nelko-sticker-grid">
                  {visibleNelkoMaterials.map((material) => (
                    <button
                      key={material.id}
                      title={`Nelko material #${material.id}`}
                      aria-label={`Add Nelko material ${material.id}`}
                      onClick={() => addSticker(nelkoStickerId(material.id))}
                    >
                      <img
                        src={nelkoMaterialSource(material)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                      <small>#{material.id}</small>
                    </button>
                  ))}
                </div>
                <div className="sticker-pagination">
                  <button
                    className="button quiet"
                    disabled={safeNelkoPage === 0}
                    onClick={() => setNelkoPage(safeNelkoPage - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    {safeNelkoPage + 1} / {nelkoPageCount}
                  </span>
                  <button
                    className="button quiet"
                    disabled={safeNelkoPage + 1 >= nelkoPageCount}
                    onClick={() => setNelkoPage(safeNelkoPage + 1)}
                  >
                    Next
                  </button>
                </div>
              </>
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
              <button className="button quiet" onClick={duplicateSelection} disabled={!selection}>
                Duplicate
              </button>
              <button className="button quiet" onClick={() => moveSelection("forward")} disabled={!selection}>
                Forward
              </button>
              <button className="button quiet" onClick={() => moveSelection("backward")} disabled={!selection}>
                Backward
              </button>
              <button
                className="button quiet"
                onClick={() => canvasRef.current?.centerSelection("horizontal")}
                disabled={!selection}
              >
                Center H
              </button>
              <button
                className="button quiet"
                onClick={() => canvasRef.current?.centerSelection("vertical")}
                disabled={!selection}
              >
                Center V
              </button>
              <button
                className="button quiet"
                onClick={() =>
                  selectedLayer &&
                  updateSelectedLayer({ locked: !selectedLayer.locked })
                }
                disabled={!selectedLayer}
              >
                {selectedLayer?.locked ? "Unlock" : "Lock"}
              </button>
            </div>
            <button
              className="button danger quiet"
              onClick={deleteSelection}
              disabled={!selection}
            >
              Delete selected layer
            </button>
          </PanelSection>
        </aside>

        <section className="canvas-column">
          <div className="canvas-heading">
            <div>
              <p className="section-label">Canvas</p>
              <h2>Compose your label</h2>
            </div>
            <p>Anything outside the white label is cropped.</p>
          </div>
          <div className="canvas-viewport">
            <LabelCanvas
              ref={canvasRef}
              widthMm={designDimensions.widthMm}
              heightMm={designDimensions.heightMm}
              document={document}
              onDocumentChange={setDocument}
              selection={selection}
              onSelectionChange={setSelection}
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
              {isPrinting ? `Sending ${printProgress}%` : "Print label"}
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
