# Repository Instructions

## Objective

Maintain Label Studio as a client-side editor and direct Bluetooth printer for
the Nelko PL70e-BT. Preserve privacy, accurate physical output, and a usable
desktop/mobile editing experience.

## Working loop

1. Read the relevant context pointer below before changing that area.
2. Reproduce the behavior at the narrowest real seam.
3. Make one coherent change using the existing module interfaces.
4. Run `npm test` and `npm run build`.
5. Physically print when changing rasterization, orientation, TSPL, QR output,
   BLE transport, media sizing, or printer settings.
6. Deliver production through a merged GitHub pull request. Cloudflare Workers
   Builds owns deployment; verify public asset hashes and affected behavior
   after the merge-triggered release.

The change is complete when automated checks pass and every affected physical
or browser-specific invariant has been exercised at its real seam.

## Invariants

- The application remains client-side. Photos and designs stay in the browser.
- Design orientation and physical media orientation are separate. A landscape
  4x6 design rotates into the printer's fixed 4-inch-wide media feed.
- PL70e bitmap polarity is empirical: cleared bits print black.
- QR output stays hard black/white with a quiet zone and must scan after print.
- BLE writes use known PL70e GATT channels and paced checkpoints; throughput
  changes require a complete physical print.
- The printer accepts one BLE central at a time.
- iPhone printing uses Bluefy. Safari and Chrome on iOS do not expose Web
  Bluetooth directly.
- Production releases originate from GitHub merges to `main`; Cloudflare
  Workers Builds performs the deployment.
- Generated output, dependencies, credentials, APKs, and local Cloudflare state
  remain untracked.

## Context pointers

- **Editor model:** Read `docs/architecture.md` when changing layers, history,
  canvas transforms, templates, stickers, selection, or responsive editing.
- **Printing:** Read `docs/printing.md` before changing BLE, TSPL, rasterization,
  dithering, QR rendering, orientation, media sizing, or physical print output.
- **Deployment:** Read `docs/deployment.md` before changing Cloudflare config,
  domains, production builds, or deployment commands.
- **Contributions:** Read `CONTRIBUTING.md` before preparing a commit or pull
  request.

## Repository hygiene

- Use the package scripts as the command source of truth.
- Keep behavior behind the existing modules instead of adding parallel state or
  transport paths.
- Add focused tests for new document operations, print encoding, orientation,
  and browser detection.
- Keep source and documentation changes together when an invariant or interface
  changes.
