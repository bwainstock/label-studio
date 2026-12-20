# Open Stickers

These SVGs are from Craftwork's official
[Open Stickers](https://openstickers.craftwork.design/) site.

- Product: <https://craftwork.design/product/open-stickers>
- Official SVG endpoints:
  `https://openstickers.craftwork.design/img/{it,nature,life,shape}-N.svg`
- Authorization: on 2026-12-19, the repository owner confirmed explicit
  permission to bundle and redistribute the artwork in this end-user-editable
  sticker library, with no additional conditions.
- Imported categories: technologies, nature, life, and shapes

Some official SVG responses contain trailing bytes after the first complete
`</svg>` document. The sync script deterministically removes only that trailing
content and rejects embedded or externally referenced resources.

The original colorful vector artwork is otherwise preserved. Label Studio
performs its normal luminance and monochrome conversion at print time.
