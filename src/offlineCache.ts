import {
  loadNelkoMaterialCatalog,
  nelkoMaterialSource,
  type NelkoMaterial,
  type NelkoMaterialCatalog,
} from "./nelkoMaterialCatalog";
import {
  STICKER_PACK_CATALOG,
  stickerPackAssetSource,
  type StickerPackAsset,
} from "./stickerPackCatalog";

const SHELL_CACHE = "label-studio-shell-v1";
const MATERIAL_CACHE = "label-studio-materials-v1";
const DOWNLOAD_CONCURRENCY = 6;
const STORAGE_MARGIN_BYTES = 8 * 1024 * 1024;
const CONTROL_RELOAD_KEY = "label-studio-service-worker-control-reload";

export type OfflineCacheState =
  | { phase: "preparing"; completed: 0; total: 0 }
  | {
      phase: "downloading";
      completed: number;
      total: number;
      persistent: boolean;
    }
  | { phase: "ready"; completed: number; total: number; persistent: boolean }
  | { phase: "unsupported"; completed: 0; total: 0; message: string }
  | {
      phase: "error";
      completed: number;
      total: number;
      message: string;
    };

let state: OfflineCacheState = { phase: "preparing", completed: 0, total: 0 };
let preparation: Promise<void> | null = null;
const listeners = new Set<(nextState: OfflineCacheState) => void>();

function emit(nextState: OfflineCacheState) {
  state = nextState;
  for (const listener of listeners) listener(nextState);
}

export function subscribeOfflineCache(
  listener: (nextState: OfflineCacheState) => void,
): () => void {
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
}

function absoluteUrl(path: string): string {
  return new URL(path, window.location.origin).href;
}

function collectShellUrls(): string[] {
  const urls = new Set<string>([
    absoluteUrl("/"),
    absoluteUrl("/index.html"),
    absoluteUrl("/service-worker.js"),
  ]);

  document
    .querySelectorAll<HTMLScriptElement>("script[src]")
    .forEach((element) => urls.add(new URL(element.src, window.location.href).href));
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]')
    .forEach((element) => urls.add(new URL(element.href, window.location.href).href));

  return [...urls];
}

async function registerServiceWorker(): Promise<ServiceWorkerRegistration> {
  try {
    await navigator.serviceWorker.register("/service-worker.js", { scope: "/" });
  } catch (error) {
    const existing = await navigator.serviceWorker.getRegistration("/");
    if (!existing) throw error;
  }
  return navigator.serviceWorker.ready;
}

async function ensureServiceWorkerControl() {
  if (navigator.serviceWorker.controller) {
    sessionStorage.removeItem(CONTROL_RELOAD_KEY);
    return;
  }

  await new Promise<void>((resolve) => {
    const timeout = window.setTimeout(resolve, 1500);
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => {
        window.clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );
  });

  if (navigator.serviceWorker.controller) {
    sessionStorage.removeItem(CONTROL_RELOAD_KEY);
    return;
  }

  if (!sessionStorage.getItem(CONTROL_RELOAD_KEY)) {
    sessionStorage.setItem(CONTROL_RELOAD_KEY, "true");
    window.location.reload();
    await new Promise<never>(() => {});
  }

  throw new Error("Reload once while online to finish enabling offline access.");
}

async function cacheShellResource(cache: Cache, url: string) {
  const cached = await cache.match(url, { ignoreVary: true });
  try {
    const response = await fetch(url, { cache: "reload" });
    if (!response.ok) {
      throw new Error(`Could not cache ${new URL(url).pathname} (${response.status}).`);
    }
    await cache.put(url, response);
  } catch (error) {
    if (!cached) throw error;
  }
}

async function cacheAppShell() {
  const cache = await caches.open(SHELL_CACHE);
  const shellUrls = collectShellUrls();
  await Promise.all(shellUrls.map((url) => cacheShellResource(cache, url)));

  const currentUrls = new Set(shellUrls);
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/assets/") && !currentUrls.has(request.url)) {
      await cache.delete(request);
    }
  }
}

async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return navigator.storage.persist ? navigator.storage.persist() : false;
  } catch {
    return false;
  }
}

function materialRequestUrl(
  material: NelkoMaterial,
  origin = window.location.origin,
): string {
  return new URL(nelkoMaterialSource(material), origin).href;
}

export function findMissingMaterials(
  catalog: NelkoMaterialCatalog,
  cachedUrls: ReadonlySet<string>,
  origin?: string,
): NelkoMaterial[] {
  return catalog.materials.filter(
    (material) => !cachedUrls.has(materialRequestUrl(material, origin)),
  );
}

function stickerPackRequestUrl(
  asset: StickerPackAsset,
  origin = window.location.origin,
): string {
  return new URL(stickerPackAssetSource(asset), origin).href;
}

export function findMissingStickerPackAssets(
  assets: StickerPackAsset[],
  cachedUrls: ReadonlySet<string>,
  origin?: string,
): StickerPackAsset[] {
  return assets.filter(
    (asset) => !cachedUrls.has(stickerPackRequestUrl(asset, origin)),
  );
}

async function ensureStorageCapacity(missingAssets: Array<{ bytes: number }>) {
  if (!navigator.storage?.estimate || missingAssets.length === 0) return;

  const estimate = await navigator.storage.estimate();
  if (estimate.quota === undefined || estimate.usage === undefined) return;

  const requiredBytes =
    missingAssets.reduce((sum, asset) => sum + asset.bytes, 0) +
    STORAGE_MARGIN_BYTES;
  const availableBytes = estimate.quota - estimate.usage;
  if (availableBytes < requiredBytes) {
    throw new Error(
      `Offline stickers need about ${Math.ceil(requiredBytes / 1024 / 1024)} MiB, ` +
        `but this browser reports only ${Math.floor(availableBytes / 1024 / 1024)} MiB free.`,
    );
  }
}

async function fetchForCache(url: string): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, { cache: "reload" });
      if (!response.ok) {
        throw new Error(`${new URL(url).pathname} returned ${response.status}.`);
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** (attempt - 1)));
      }
    }
  }

  throw lastError;
}

async function cacheStickerAssets(
  catalog: NelkoMaterialCatalog,
  persistent: boolean,
) {
  const cache = await caches.open(MATERIAL_CACHE);
  await cache.put(
    "/nelko-materials/catalog.json",
    new Response(JSON.stringify(catalog), {
      headers: { "Content-Type": "application/json" },
    }),
  );

  const cachedRequests = await cache.keys();
  const cachedUrls = new Set(cachedRequests.map((request) => request.url));
  const missingMaterials = findMissingMaterials(catalog, cachedUrls);
  const missingStickerPackAssets = findMissingStickerPackAssets(
    STICKER_PACK_CATALOG.assets,
    cachedUrls,
  );
  const missingAssets = [
    ...missingMaterials.map((material) => ({
      bytes: material.bytes,
      url: materialRequestUrl(material),
    })),
    ...missingStickerPackAssets.map((asset) => ({
      bytes: asset.bytes,
      url: stickerPackRequestUrl(asset),
    })),
  ];
  await ensureStorageCapacity(missingAssets);

  const total = catalog.count + STICKER_PACK_CATALOG.assets.length;
  let completed = total - missingAssets.length;
  let nextIndex = 0;
  let lastReported = completed;
  emit({ phase: "downloading", completed, total, persistent });

  async function worker() {
    while (nextIndex < missingAssets.length) {
      const index = nextIndex;
      nextIndex += 1;
      const { url } = missingAssets[index];
      await cache.put(url, await fetchForCache(url));
      completed += 1;

      if (completed === total || completed - lastReported >= 10) {
        lastReported = completed;
        emit({
          phase: "downloading",
          completed,
          total,
          persistent,
        });
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(DOWNLOAD_CONCURRENCY, missingAssets.length) },
      () => worker(),
    ),
  );

  const desiredUrls = new Set(
    [
      ...catalog.materials.map((material) => materialRequestUrl(material)),
      ...STICKER_PACK_CATALOG.assets.map((asset) =>
        stickerPackRequestUrl(asset),
      ),
    ],
  );
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    if (
      (url.pathname.startsWith("/nelko-materials/") ||
        url.pathname.startsWith("/sticker-packs/")) &&
      url.pathname !== "/nelko-materials/catalog.json" &&
      !desiredUrls.has(request.url)
    ) {
      await cache.delete(request);
    }
  }

  emit({
    phase: "ready",
    completed: total,
    total,
    persistent,
  });
}

async function prepareOfflineCache() {
  if (
    !("serviceWorker" in navigator) ||
    !("caches" in window) ||
    !window.isSecureContext
  ) {
    emit({
      phase: "unsupported",
      completed: 0,
      total: 0,
      message: "Offline caching requires HTTPS and service-worker support.",
    });
    return;
  }

  emit({ phase: "preparing", completed: 0, total: 0 });
  await registerServiceWorker();
  await ensureServiceWorkerControl();
  const persistent = await requestPersistentStorage();
  const catalog = await loadNelkoMaterialCatalog();
  await cacheAppShell();
  await cacheStickerAssets(catalog, persistent);
}

export function startOfflineCache(options?: { retry?: boolean }): Promise<void> {
  if (state.phase === "ready") return Promise.resolve();
  if (preparation) return preparation;
  if (state.phase === "error" && !options?.retry) return Promise.resolve();

  preparation = prepareOfflineCache()
    .catch((error) => {
      emit({
        phase: "error",
        completed: state.completed,
        total: state.total,
        message:
          error instanceof Error ? error.message : "Offline preparation failed.",
      });
    })
    .finally(() => {
      preparation = null;
    });

  return preparation;
}

export function resetOfflineCacheForTests() {
  state = { phase: "preparing", completed: 0, total: 0 };
  preparation = null;
  listeners.clear();
}
