# Contributing

## Setup

```bash
npm install
npm run dev
```

Use Chrome or Edge for Web Bluetooth. Keep the printer disconnected from other
devices while testing.

## Change workflow

1. Read `AGENTS.md` and the referenced document for the area being changed.
2. Add focused tests with the implementation.
3. Run:

   ```bash
   npm test
   npm run build
   ```

4. Physically print for output, transport, QR, media, or orientation changes.
5. Keep generated files and local credentials untracked.

## Pull requests

Describe the user-visible outcome, the invariant affected, and the strongest
validation performed. Include a screenshot for editor changes and the physical
result for print-pipeline changes. Merging a pull request to `main` is the only
production deployment path.
