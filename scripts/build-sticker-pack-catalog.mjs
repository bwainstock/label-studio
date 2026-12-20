import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ASSET_DIRECTORY = fileURLToPath(
  new URL("../public/sticker-packs/", import.meta.url),
);
const CATALOG_PATH = fileURLToPath(
  new URL("../src/stickerPacks.json", import.meta.url),
);
const EXPECTED_OPEN_PEEPS_ASSETS = 189;

const openPeeps = {
  id: "open-peeps",
  name: "Open Peeps",
  creator: "Pablo Stanley",
  sourceUrl: "https://www.openpeeps.com/",
  licenseName: "CC0 1.0",
  licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  categories: [
    { id: "bust", name: "Busts" },
    { id: "standing", name: "Standing" },
    { id: "sitting", name: "Sitting" },
    { id: "covid-19", name: "COVID-19" },
  ],
};

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function dimensions(svg, file) {
  const match = svg.match(/\bviewBox="([^"]+)"/);
  if (!match) throw new Error(`${file} has no SVG viewBox.`);

  const values = match[1].trim().split(/\s+/).map(Number);
  if (values.length !== 4 || values.some((value) => !Number.isFinite(value))) {
    throw new Error(`${file} has an invalid SVG viewBox.`);
  }

  const width = Math.abs(values[2]);
  const height = Math.abs(values[3]);
  if (width === 0 || height === 0) {
    throw new Error(`${file} has an empty SVG viewBox.`);
  }
  return { width, height };
}

function assetName(categoryId, basename) {
  const number = basename.match(/(\d+)$/)?.[1];
  if (!number) throw new Error(`Could not name ${categoryId}/${basename}.`);

  if (categoryId === "bust") return `Bust ${number}`;
  if (categoryId === "standing") return `Standing ${number}`;
  if (categoryId === "sitting") return `Sitting ${number}`;
  if (basename.startsWith("bust-mask-")) return `Masked bust ${number}`;
  if (basename.startsWith("doc-nurse-")) return `Doctor or nurse ${number}`;
  if (basename.startsWith("pose-mask-")) return `Masked standing ${number}`;
  if (basename.startsWith("sit-mask-")) return `Masked sitting ${number}`;
  throw new Error(`Could not name ${categoryId}/${basename}.`);
}

async function collectOpenPeepsAssets() {
  const assets = [];

  for (const category of openPeeps.categories) {
    const directory = path.join(ASSET_DIRECTORY, openPeeps.id, category.id);
    const entries = (await readdir(directory))
      .filter((entry) => entry.endsWith(".svg"))
      .sort((left, right) =>
        left.localeCompare(right, undefined, { numeric: true }),
      );

    for (const entry of entries) {
      const file = path.posix.join(openPeeps.id, category.id, entry);
      const absolutePath = path.join(directory, entry);
      const contents = await readFile(absolutePath);
      const source = contents.toString("utf8");
      if (/<(?:script|foreignObject|image)\b/i.test(source)) {
        throw new Error(`${file} contains unsupported embedded content.`);
      }

      const basename = path.basename(entry, ".svg");
      assets.push({
        id: `${category.id}-${basename}`,
        packId: openPeeps.id,
        categoryId: category.id,
        name: assetName(category.id, basename),
        ...dimensions(source, file),
        file,
        bytes: contents.length,
        sha256: sha256(contents),
      });
    }
  }

  if (assets.length !== EXPECTED_OPEN_PEEPS_ASSETS) {
    throw new Error(
      `Expected ${EXPECTED_OPEN_PEEPS_ASSETS} Open Peeps assets, found ${assets.length}.`,
    );
  }
  return assets;
}

const catalog = {
  schemaVersion: 1,
  packs: [openPeeps],
  assets: await collectOpenPeepsAssets(),
};

await writeFile(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`Indexed ${catalog.assets.length} sticker pack assets.`);
