# Label Studio

A privacy-first, client-side label designer and Bluetooth printer for the
**Nelko PL70e-BT**. Compose text, uploaded or captured photos, QR codes,
monochrome stickers, and hand-drawn graffiti in the browser, preview the exact
thermal bitmap, then send it directly to the printer over Bluetooth Low Energy.

**Live app:** [printer.b4rry.net](https://printer.b4rry.net)

![Label Studio editor](docs/assets/label-studio.png)

## Make a change with Claude

Paste the prompt below into Claude Code from any directory. Claude will clone
the repository, load its instructions, and then ask what you want changed.
The GitHub account running Claude needs write access to this repository so its
branch receives an automatic Cloudflare Preview.

```text
Set up a working copy of the Label Studio repository and help me contribute a
change.

Repository: https://github.com/bwainstock/label-studio

Use your terminal to complete this workflow:

1. Verify that Git, GitHub CLI, Node.js, and npm are available. Run
   `gh auth status`. If GitHub authentication requires user interaction, tell
   me the exact command to run and wait for me to finish it.
2. Clone the repository into a new directory without overwriting any existing
   files, then enter the cloned repository.
3. Read `CLAUDE.md` and follow every instruction and context pointer it loads.
   Read the repository files directly instead of asking me to provide them.
4. Ask me what feature, fix, or other change I want.
5. Fetch the latest canonical `main` branch and create a branch named
   `claude-<short-description>` using only lowercase letters, numbers, and
   hyphens.
6. Implement my request using the repository's existing patterns and complete
   every validation required by its instructions.
7. Commit the finished change and push the branch directly to
   `bwainstock/label-studio`. If my account lacks write access, stop and explain
   that repository collaborator access is required; do not create a fork.
8. Open a pull request targeting `main`. Do not merge it.
9. Wait for the `Workers Builds: nelko-label-studio` pull request check. If it
   fails, inspect the build details, fix the failure, push the correction, and
   wait again until the check passes.
10. Read the Cloudflare pull request comment and verify the stable branch URL:
    `https://<branch-name>-nelko-label-studio.tigren.workers.dev`. Also capture
    the immutable deployment URL from the comment when present.
11. Report the pull request URL, stable Preview URL, immutable deployment URL,
    completed validation, and any manual or physical testing that remains.
```

## Highlights

- Direct PL70e-BT discovery and printing through Web Bluetooth
- Text, photo, QR-code, sticker, and graffiti layers
- Pen and mist, dense, or splatter spray drawing
- Categorized Open Peeps and Open Stickers libraries
- Move, resize, rotate, crop, duplicate, reorder, lock, hide, and center layers
- Keyboard shortcuts for common selected-layer operations
- Undo and redo
- Standard thermal-label sizes with portrait and landscape composition
- Exact black-and-white thermal output preview
- Adjustable density, threshold, dithering, inversion, and copy count
- Responsive desktop and mobile editor
- Client-side processing: uploaded photos never leave the browser

## Browser support

| Platform | Recommended browser | Notes |
|---|---|---|
| macOS | Chrome or Edge | Web Bluetooth works directly |
| Android | Chrome, Edge, Samsung Internet, or Opera | Web Bluetooth works directly |
| iPhone/iPad | [Bluefy](https://apps.apple.com/us/app/bluefy-web-ble-browser/id1492822055) | Safari and Chrome on iOS do not expose Web Bluetooth |

The printer accepts one Bluetooth connection at a time. Disconnect it from the
NELKO/Shipping Printer Pro app or another computer before discovering it here.

## Quick start

Requirements:

- Node.js 22+
- npm
- A Chromium browser with Web Bluetooth
- A powered-on PL70e-BT within Bluetooth range

```bash
npm install
npm run dev
```

Open the localhost URL printed by Vite, click **Discover printer**, choose the
`PL70e-BT_*` device, compose a label, inspect **Thermal preview**, and print.
The header downloads the app and full sticker libraries in the background;
wait for **Ready offline** before disconnecting Wi-Fi.

The checked-in sticker-pack metadata can be rebuilt after changing
`public/sticker-packs/` with:

```bash
npm run catalog:sticker-packs
```

The authorized Craftwork Open Stickers pack can be refreshed from its official
SVG endpoints with:

```bash
npm run sync:open-stickers-assets
```

## Production build

```bash
npm test
npm run build
npm run preview
```

The production output is a static client-side application in `dist/`.

## Deploying to Cloudflare

Cloudflare Workers Builds deploys every commit on `main` to
[printer.b4rry.net](https://printer.b4rry.net). Commits on other repository
branches receive an isolated Preview URL, which Cloudflare posts on the pull
request.

Run the one-time integration wizard when connecting or repairing automated
builds:

```bash
./scripts/setup-cloudflare-builds.sh
```

Production is released only by merging a pull request to `main`. The local
`npm run deploy` command exits with that workflow reminder; Cloudflare's
repository-scoped build owns the actual deployment.

See [`docs/deployment.md`](docs/deployment.md) for the automated build commands,
Preview behavior, and verification checklist.

## How printing works

1. The editor renders the design with React and Konva.
2. The label is exported at the PL70e's native 203 DPI.
3. Photos are converted to monochrome with thresholding or Floyd-Steinberg
   dithering.
4. The bitmap is encoded as TSPL and streamed to the printer's BLE GATT write
   characteristic.
5. Landscape artwork is rotated into the printer's fixed physical media feed,
   avoiding printhead clipping.

The main modules are:

- `src/editorModel.ts` — ordered printable layers and layer operations
- `src/graffiti.ts` — deterministic pen gestures and spray patterns
- `src/CameraCapture.tsx` — browser camera preview, capture, and stream cleanup
- `src/LabelCanvas.tsx` — interactive canvas and full-resolution export
- `src/printer.ts` — rasterization, thermal preview, TSPL, and BLE transport
- `src/stickerCatalog.ts` — unified licensed sticker-pack lookup
- `src/stickerPackCatalog.ts` — licensed local sticker-pack metadata and URLs
- `src/offlineCache.ts` — resumable offline preparation and progress
- `public/service-worker.js` — offline request handling
- `public/sticker-packs/` — licensed SVG artwork and source notes

## Testing

```bash
npm test
```

Tests cover editor document operations, orientation and physical-media
rotation, bitmap polarity, thermal reconstruction, TSPL framing, Bluetooth
write pacing, and browser support detection.

## Contributing and agent guidance

- [`CONTRIBUTING.md`](CONTRIBUTING.md) describes the contribution workflow.
- [`AGENTS.md`](AGENTS.md) is the canonical instruction file for coding agents.
- [`CLAUDE.md`](CLAUDE.md) loads the same instructions for Claude Code.

## Privacy

- Images remain local to the browser.
- Camera frames are captured locally and camera tracks stop after capture,
  cancel, or close.
- No application backend, account, analytics, or upload service is required.
- The app shell and sticker packs are cached locally for offline use.
- Bluetooth permission is granted by the browser for a user-selected device.
- Cloudflare serves only the static application assets.

## Research and acknowledgements

- The BLE/TSPL investigation was informed by
  [Orbsa/Nelko-PL70e-CUPS](https://github.com/Orbsa/Nelko-PL70e-CUPS).
- Open Peeps and Open Stickers provenance and permission decisions are
  documented in
  [`docs/open-stickers-open-peeps-research.md`](docs/open-stickers-open-peeps-research.md).
- The product-feature comparison behind the roadmap is documented in
  [`docs/printer-app-feature-research.md`](docs/printer-app-feature-research.md).
- NELKO, PL70e-BT, and other product names are trademarks of their respective
  owners. This is an independent project.

## Project status

The app has been tested with a Nelko PL70e-BT on macOS and iPhone through
Bluefy. Printer firmware variants may expose different BLE characteristics;
the transport includes the known PL70e write channels.
