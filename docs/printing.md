# Printing

Read this document before changing Bluetooth, TSPL, rasterization, dithering,
QR rendering, orientation, media sizing, or physical output.

## Physical model

The PL70e has an approximately 4-inch-wide, 203-DPI printhead. Media advances
along the other axis. Physical media dimensions remain fixed regardless of the
editor orientation.

For a landscape 4x6 design:

- Editor: 6 inches wide by 4 inches high
- Physical media: 4 inches wide by 6 inches long
- Export: rotate the artwork into the physical media bitmap

Sending a 6-inch-wide bitmap clips at the printhead and creates blank feed.

## Raster pipeline

1. Export the Konva stage at the physical media dot dimensions.
2. Composite transparency onto white.
3. Convert RGB to luminance.
4. Apply thresholding or Floyd-Steinberg dithering.
5. Pack eight pixels per byte, most-significant pixel first.
6. Clear a bit for black and set it for white.
7. Build an uncompressed TSPL `BITMAP` command followed by `PRINT`.

The binary bitmap begins immediately after the `BITMAP` command comma. A line
break before the binary data shifts and corrupts the raster.

Thermal preview reconstructs pixels from the packed raster. It is the strongest
non-physical assertion for polarity, dithering, inversion, orientation, and
clipping.

## QR output

- Generate a pure black/white QR image with a four-module quiet zone.
- Keep photo dithering from changing black or white modules.
- Print and scan after changing QR generation, scaling, export, or media logic.

## Bluetooth transport

Discovery filters on the `PL70e-BT` name prefix and requests these services:

- `0000fff0-0000-1000-8000-00805f9b34fb`
- `0000fee7-0000-1000-8000-00805f9b34fb`
- `49535343-fe7d-4ae5-8fa9-9fafd205e455`

Known write characteristics:

- `0000fff2-0000-1000-8000-00805f9b34fb`
- `0000fec7-0000-1000-8000-00805f9b34fb`
- `49535343-8841-43f4-a8d4-ecbe34729bb3`

Jobs use 180-byte chunks. Fast writes are grouped behind acknowledged
checkpoints so the printer buffer drains without paying for an acknowledgement
on every chunk.

## Browser support

- macOS: Chrome or Edge
- Android: Chromium browsers with Web Bluetooth
- iPhone/iPad: Bluefy

Discovery must originate from a user gesture. The printer must be disconnected
from other apps and devices.

## Physical validation checklist

- Correct width and feed length
- Correct portrait/landscape rotation
- No clipped right edge or blank trailing media
- Black background polarity is correct
- Photo detail is acceptable at current threshold/dither settings
- QR scans
- Complete job arrives without corruption
- Send time remains acceptable
