# Open Stickers and Open Peeps research

Research date: 2026-12-19

## Recommendation

Ship Open Peeps from the creator-provided archive and Open Stickers from
Craftwork's official SVG endpoints. The repository owner confirmed that
Craftwork granted explicit permission for Open Stickers to be bundled and
redistributed in this end-user-editable library with no additional conditions.

## Licensing

### Open Peeps

[Open Peeps](https://www.openpeeps.com/) is published by Pablo Stanley under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en).
CC0 permits copying, modification, redistribution, and commercial use without
required attribution. It does not waive unrelated trademark, patent, privacy,
or publicity rights.

The creator-linked
[flat-assets archive](https://www.dropbox.com/s/03cbm4gwfkvxr2j/Open%20Peeps%20Flat%20Assets.zip?dl=1)
contains complete templates as well as mix-and-match components. The complete
templates are the safer app fit because their view boxes already contain
composed artwork. The imported archive's SHA-256 is
`ad7c0d6bfaedf912a37e75aa90c52a09011804e6ae0ccd93b5b5ee9735768212`.

| Category | SVG | PNG |
|---|---:|---:|
| Bust templates | 105 | 105 |
| Standing templates | 30 | 30 |
| Sitting templates | 18 | 14 |
| COVID-19 templates | 36 | 36 |
| Separate components | 169 | 0 |

All 358 supplied SVG files parsed as XML during inspection. The 185 supplied
PNGs contain transparent, partially transparent, and opaque pixels. The
project's "over 584,688" figure describes possible combinations, not the
number of supplied files.

### Open Stickers

The official [Open Stickers site](https://openstickers.craftwork.design/)
advertises 80 PNG/SVG illustrations: 20 each in Technologies, Nature, Life,
and Shapes. The linked sources are Craftwork's
[product page](https://craftwork.gumroad.com/l/gxaylb) and
[Figma file](https://www.figma.com/community/file/1103720038824631191/Open-Stickers-from-Craftwork).

Craftwork's standard [license](https://craftwork.design/license) prohibits
redistributing items under the free Commercial License. The Extended License
does not clearly authorize exposing the artwork as an editable asset library
and still restricts sharing the item itself or lightly modified copies.
Recoloring or rasterizing the SVGs does not remove those restrictions.
Craftwork's [terms of use](https://craftwork.design/terms-of-use) also restrict
automated collection.

On 2026-12-19, the repository owner confirmed explicit permission to bundle
and redistribute Open Stickers in this app, including its end-user-editable
sticker picker, with no additional conditions. That authorization is the basis
for importing the pack; the standard public license alone is not.

The terms state that files downloaded under earlier license versions retain
the terms in effect when acquired, so a previously licensed copy would need
its original license reviewed separately.

## Format decisions

Keep the Open Peeps templates as their original SVGs rather than converting
them to PNG:

- The templates are already transparent black-and-white vectors.
- SVG preserves detail at every editor and 203-DPI print size.
- PNG conversion would add storage and an unnecessary rasterization step.
- Label Studio already composites transparency onto white, computes luminance,
  and thresholds or dithers the exported canvas before printing.

If a future pack only supplies color raster artwork, preserve its alpha channel
and validate the result in thermal preview before inclusion. Do not make every
white pixel transparent because white shapes can be intentional artwork.

Keep Open Stickers as SVG as well. The official artwork is colorful, but the
existing print pipeline already converts the composed canvas to luminance and
then thresholds or dithers it. Preserving vectors avoids an unnecessary PNG
conversion and lets thermal preview remain the decision seam for each design.
