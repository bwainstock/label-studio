# Deployment

Read this document before changing Cloudflare configuration, production builds,
custom domains, or deployment commands.

## Production target

- Worker: `nelko-label-studio`
- Custom domain: `https://printer.b4rry.net`
- Hosting: Cloudflare Worker with Static Assets
- Configuration: `cloudflare.config.ts`
- Production branch: `main`

The app is static and client-side. Deployment must not introduce a server-side
image or design upload path.

## Merge-driven deployment

Cloudflare Workers Builds is connected directly to the GitHub repository:

- Every pull request merged to `main` runs `npm test`, builds the app, and
  deploys production.
- Every commit on another repository branch creates or updates an isolated
  Worker Preview.
- Pull requests receive a Cloudflare comment containing the stable branch
  Preview URL and the immutable deployment URL.

Workers Builds uses these repository-owned commands:

```text
Production build command: npm test && npm run build
Production deploy command: npm run deploy:prebuilt
Preview build command: leave empty
Preview command: npm run deploy:preview
```

The Preview command owns validation, compilation, and deployment so it works
from a clean checkout without depending on a separate Preview build phase.
`deploy:prebuilt` and `deploy:preview` are CI entry points owned by Cloudflare
Workers Builds.

Run the one-time setup wizard when connecting or repairing the GitHub
integration:

```bash
./scripts/setup-cloudflare-builds.sh
```

The GitHub App connection and branch controls live in Cloudflare Workers
Builds. Runtime and Preview behavior remain defined by
`cloudflare.config.ts`.

Existing Workers require a one-time, irreversible migration from legacy
version builds to isolated Worker Previews. The setup wizard walks through that
switch and enables the public `workers.dev` Preview host.

## GitHub delivery workflow

1. Push a branch and open a pull request.
2. Validate the Worker Preview attached to the pull request.
3. Merge the pull request to `main`.
4. Let Cloudflare Workers Builds deploy production.
5. Run the production verification checklist below.

Local `npm run deploy` exits with these instructions. Preview and production
deploy commands run only inside the repository-connected Cloudflare build.

## Verify

After deployment:

1. Fetch `/` over HTTPS and confirm the current hashed JS and CSS assets.
2. Fetch a deep path and confirm SPA fallback returns the app.
3. Open the public site in a supported browser.
4. Exercise the behavior changed by the deployment.
5. Wait for **Ready offline**, disable connectivity, reload, and confirm the
   editor, graffiti tools, and sticker picker still work.
6. Perform a physical print when printing invariants changed.

For a branch Preview, confirm Cloudflare returned both the stable Preview URL
and immutable deployment URL, then repeat the browser-specific checks affected
by the change.

Do not store tokens, account IDs, generated `.cloudflare` output, or local
authentication files in the repository.
