# Printer App Feature Research

## Scope

This comparison covers eight first-party printer apps and workflows:

- [NELKO](https://apps.apple.com/us/app/nelko/id1659386800)
- [Shipping Printer Pro for PL70e-BT](https://nelko.com/pages/how-to-print-wirelessly-from-phone-to-pl70e-bt)
- [Brother iPrint&Label](https://www.brother-usa.com/apps/label-makers-printers/iprint-label)
- [NIIMBOT](https://www.niimbot.com/us/soft/yunDaYin)
- [Phomemo Print Master](https://apps.apple.com/us/app/print-master/id1467113436)
- [Epson Label Editor Mobile](https://labelworks.epson.com/pages/label-editor-mobile)
- [Canon SELPHY Photo Layout](https://apps.apple.com/us/app/selphy-photo-layout/id1349015402)
- [HP Sprocket](https://apps.apple.com/us/app/hp-sprocket/id1132331237)

NELKO's current PL70e phone instructions specifically use Shipping Printer Pro.
Features advertised for the separate NELKO app should not be assumed to work
with the PL70e. [NELKO PL70e guide](https://nelko.com/pages/how-to-print-wirelessly-from-phone-to-pl70e-bt)

## Common feature matrix

A check means the feature is documented by a first-party source. A blank means
it was not established, not necessarily that the feature is absent.

| App | Templates | Icons/stickers | Barcode | QR | Images | CSV/Excel | PDF | Print/connect |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| NELKO | ✓ | ✓ | ✓ | ✓ | ✓ |  |  | ✓ |
| Shipping Printer Pro |  |  |  |  |  |  | ✓ | ✓ |
| Brother iPrint&Label | ✓ | ✓ | ✓ |  | ✓ |  |  | ✓ |
| NIIMBOT | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Print Master | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  | ✓ |
| Epson Label Editor Mobile | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  | ✓ |
| Canon SELPHY Photo Layout | ✓ | ✓ |  | ✓ | ✓ |  |  | ✓ |
| HP Sprocket | ✓ | ✓ |  |  | ✓ |  |  | ✓ |
| **Documented frequency** | **7/8** | **7/8** | **5/8** | **5/8** | **7/8** | **3/8** | **2/8** | **8/8** |

Canon documents embedded QR codes for SELPHY CP collages; availability varies
by model and platform.
[Canon SELPHY listing](https://apps.apple.com/us/app/selphy-photo-layout/id1349015402)

## Notable competitor workflows

- **Shipping Printer Pro:** imports PDFs, selects paper width and height, adjusts
  density and speed, receives files shared from other apps, and connects to the
  PL70e over Bluetooth.
  [NELKO guide](https://nelko.com/pages/how-to-print-wirelessly-from-phone-to-pl70e-bt)
- **NELKO:** advertises over 1,000 templates, stickers, and icons. Its supported
  label-printer workflow includes reusable designs, QR codes, barcodes, and
  preview.
  [App listing](https://apps.apple.com/us/app/nelko/id1659386800) ·
  [NELKO FAQ](https://nelko.com/pages/faq-nelko)
- **Brother:** provides ready-made designs, free-form placement of text,
  symbols, and photos, contact-based address labels, and saved-label reprinting.
  [Brother iPrint&Label](https://www.brother-usa.com/apps/label-makers-printers/iprint-label)
- **NIIMBOT:** documents reusable templates, icons, QR codes, PDF import, batch
  printing, Excel-linked data, variable quantities, and automatic timestamps.
  [NIIMBOT app](https://www.niimbot.com/us/soft/yunDaYin) ·
  [Excel workflow](https://www.niimbot.com/us/blogs/how-to-print-labels-from-excel-with-niimbot-label-printer-mobile-phone)
- **Print Master:** supports spreadsheet-driven batches with row preview and
  selection, plus standard and custom dimensions.
  [Batch guide](https://phomemo.com/blogs/guides/how-to-batch-print-different-address-labels) ·
  [M110 setup](https://phomemo.com/en-it/blogs/guides/m110-setup-guide-from-unboxing-to-printing-in-5-minutes)
- **Epson:** documents symbols, frames, imported images, shapes, QR and Data
  Matrix codes, linear barcode symbologies, CSV bulk labels, saved designs,
  margins, and connected tape-width detection.
  [Epson Label Editor Mobile](https://labelworks.epson.com/pages/label-editor-mobile)
- **Canon:** includes photo layouts, collage, frames, stamps, text, image
  adjustment, tiling, and reprinting.
  [SELPHY Photo Layout](https://apps.apple.com/us/app/selphy-photo-layout/id1349015402)
- **HP Sprocket:** includes crop, rotation, brightness, contrast, filters,
  custom stickers, collages, print queues, and printer settings.
  [HP Sprocket app guide](https://h10032.www1.hp.com/ctg/Manual/c06333421.pdf)

## Current PL70e web-app baseline

The current app already supports:

- Six standard label sizes and portrait/landscape editing
- One uploaded photo with fit, fill/crop, move, resize, and rotation
- Multiple movable/resizable text layers with editable text and font size
- Bluetooth printer discovery and direct client-side printing
- Copies, density, black threshold, photo dithering, and inversion
- Responsive mobile editing and iPhone printing through Bluefy

The largest missing categories are document import, reusable designs,
scannable-code objects, editing tools, and variable-data batches.

## Recommended roadmap

### Phase 1: Highest-value additions

1. **PDF shipping-label import**
   - Import PDF files shared or uploaded from carrier and marketplace apps.
   - Include page selection, 4x6 auto-detection, crop, rotation, and scale.
   - Preserve vector-quality text/barcodes when rasterizing at 203 DPI.
   - Add "fit to label" and "actual size" modes.
   - This closes the clearest gap with Shipping Printer Pro.

2. **QR codes and linear barcodes**
   - Add draggable objects for QR, Code 128, Code 39, UPC-A, EAN-13, and ITF.
   - Settings: encoded value, human-readable caption, module size, error
     correction, rotation, and quiet-zone warning.
   - Render codes as hard black/white without photo dithering.
   - Add a post-print scan test checklist. GS1 recommends checking dimensions,
     quiet zones, contrast, and scanner readability.
     [GS1 barcode quality guidance](https://support.gs1.org/support/solutions/articles/43000734141-what-should-i-check-to-ensure-good-quality-barcodes-)

3. **Save and reopen editable designs**
   - Save locally in IndexedDB; no account should be required.
   - Include rename, duplicate, delete, recent designs, and JSON export/import.
   - Preserve label size, orientation, layers, and print settings.

4. **Starter templates**
   - Shipping label
   - Address label
   - Product name and price
   - Inventory/SKU barcode
   - Return address
   - Pantry/storage label
   - Photo greeting label
   - QR link/contact label

5. **Thermal print preview**
   - Show the actual thresholded/dithered monochrome output before printing.
   - Provide side-by-side design and print views.
   - Warn about clipped objects, fine text, and code quiet zones.

6. **Custom label dimensions**
   - Width, height, orientation, gap, and margins.
   - Save custom sizes as reusable presets.
   - Validate width against the PL70e printhead limit.

### Phase 2: Better design tools

7. **Editor essentials**
   - Undo/redo
   - Duplicate layer
   - Bring forward/send backward
   - Lock/hide layers
   - Alignment guides, snapping, center horizontally/vertically
   - Multi-select and group
   - Numeric position, size, and rotation fields

8. **Text controls**
   - Font family, weight, italic, underline
   - Alignment, line spacing, letter spacing
   - Auto-fit text to a box
   - Outline/reverse text for thermal readability
   - Curved text is lower priority than reliable box layout

9. **Shapes, frames, and useful monochrome icons**
   - Rectangle, rounded rectangle, line, circle, divider, border/frame
   - Packaging icons: fragile, recycle, keep dry, this side up, food-safe
   - Common business/social/contact icons
   - Prefer a focused monochrome library over thousands of decorative stickers

10. **Photo adjustments**
    - Brightness, contrast, exposure, sharpen, blur, and grayscale
    - Multiple dithering modes: threshold, Floyd-Steinberg, Atkinson
    - Background removal can be considered later because it adds significant
      complexity and may require a large on-device model

11. **Collage and tiling**
    - Multiple photo layers
    - Grid/collage templates
    - Tile one design multiple times across a larger label

### Phase 3: Business and batch workflows

12. **CSV/Excel batch printing**
    - Upload CSV/XLSX and map columns to text, QR, and barcode objects.
    - Preserve leading zeroes.
    - Preview records, select rows, set quantities, and print one test record.
    - Show batch progress and allow cancellation between labels.

13. **Variable fields**
    - Auto-incrementing serial number
    - Current date/time and formatted timestamp
    - Record number and total
    - Different copy quantity per record

14. **Contacts and address import**
    - Import a vCard or paste structured address data.
    - Avoid requesting broad contacts permission unless a clear user workflow
      requires it.

15. **Print queue and history**
    - Recent jobs with thumbnail, settings, timestamp, and reprint action
    - Queue multiple labels before connecting
    - Retry failed jobs explicitly; do not silently report success

### Phase 4: Hardware-specific controls

16. **Printer readiness and status**
    - Connected/disconnected state
    - Paper-out and printing indicators where firmware supports them
    - Reconnect and retry controls

17. **Verified device settings**
    - Print speed
    - Density
    - Feed direction
    - Gap/black-mark media mode
    - Calibration/feed test

These settings should be exposed only after physical PL70e testing. The current
TSPL job hard-codes a 2 mm gap and speed 4, while density is configurable.

## Suggested implementation order

| Priority | Feature | User value | Relative effort |
|---|---|---:|---:|
| 1 | Save/reopen designs | Very high | Medium |
| 2 | QR and barcodes | Very high | Medium |
| 3 | PDF shipping-label import | Very high | Medium-high |
| 4 | Thermal output preview | High | Medium |
| 5 | Undo/redo, alignment, layer controls | High | Medium |
| 6 | Starter templates | High | Low-medium |
| 7 | Custom sizes/margins | High | Low |
| 8 | Shapes/icons/text styling | Medium-high | Medium |
| 9 | CSV batch printing | High for business users | High |
| 10 | Photo adjustments/collage | Medium | Medium-high |
| 11 | Print history/queue | Medium | Medium |
| 12 | Hardware settings/status | Medium | Medium, hardware-dependent |

## Research limitations

The sources describe vendor-supported capabilities; they are not hands-on
comparative tests. Documentation gaps do not prove a feature is absent.
Photo-printer features and settings should not be transferred to the PL70e
without physical validation.
