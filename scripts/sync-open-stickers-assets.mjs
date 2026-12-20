import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const SOURCE_BASE_URL = "https://openstickers.craftwork.design/img";
const OUTPUT_DIRECTORY = fileURLToPath(
  new URL("../public/sticker-packs/open-stickers/", import.meta.url),
);
const DOWNLOAD_CONCURRENCY = 8;
const categories = [
  { id: "technologies", prefix: "it" },
  { id: "nature", prefix: "nature" },
  { id: "life", prefix: "life" },
  { id: "shapes", prefix: "shape" },
];

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function extractSvgDocument(source, file) {
  const start = source.indexOf("<svg");
  const end = source.indexOf("</svg>", start);
  if (start < 0 || end < 0) {
    throw new Error(`${file} does not contain a complete SVG document.`);
  }

  const svg = source.slice(start, end + "</svg>".length).trim();
  if (!/\bviewBox="[^"]+"/.test(svg)) {
    throw new Error(`${file} has no SVG viewBox.`);
  }
  if (/<(?:script|foreignObject|image)\b/i.test(svg)) {
    throw new Error(`${file} contains unsupported embedded content.`);
  }
  if (/(?:xlink:)?href="https?:\/\//i.test(svg)) {
    throw new Error(`${file} references an external resource.`);
  }
  return `${svg}\n`;
}

async function downloadSvg(category, number) {
  const sourceFile = `${category.prefix}-${number}.svg`;
  const sourceUrl = `${SOURCE_BASE_URL}/${sourceFile}`;
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(sourceUrl, {
        headers: { "User-Agent": "NelkoLabelStudioAssetSync/1.0" },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const source = await response.text();
      const svg = extractSvgDocument(source, sourceFile);
      const directory = path.join(OUTPUT_DIRECTORY, category.id);
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, sourceFile), svg);
      return source.trim() === svg.trim() ? 0 : 1;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(400 * 2 ** (attempt - 1));
    }
  }

  throw new Error(`Failed to download ${sourceFile}: ${lastError.message}`);
}

async function mapConcurrent(items, concurrency, callback) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await callback(items[index], index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

async function removeStaleAssets(category, desiredFiles) {
  const directory = path.join(OUTPUT_DIRECTORY, category.id);
  await mkdir(directory, { recursive: true });
  for (const entry of await readdir(directory)) {
    if (/^[a-z]+-\d+\.svg$/.test(entry) && !desiredFiles.has(entry)) {
      await unlink(path.join(directory, entry));
    }
  }
}

const downloads = categories.flatMap((category) =>
  Array.from({ length: 20 }, (_, index) => ({
    category,
    number: index + 1,
  })),
);
const repaired = await mapConcurrent(
  downloads,
  DOWNLOAD_CONCURRENCY,
  ({ category, number }) => downloadSvg(category, number),
);

for (const category of categories) {
  await removeStaleAssets(
    category,
    new Set(
      Array.from(
        { length: 20 },
        (_, index) => `${category.prefix}-${index + 1}.svg`,
      ),
    ),
  );
}

console.log(
  `Synced ${downloads.length} Open Stickers SVGs; repaired ${repaired.reduce(
    (sum, value) => sum + value,
    0,
  )} malformed responses.`,
);
