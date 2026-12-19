# Deployment

Read this document before changing Cloudflare configuration, production builds,
custom domains, or deployment commands.

## Production target

- Worker: `nelko-label-studio`
- Custom domain: `https://printer.b4rry.net`
- Hosting: Cloudflare Worker with Static Assets
- Configuration: `cloudflare.config.ts`

The app is static and client-side. Deployment must not introduce a server-side
image or design upload path.

## Deploy

Authenticate through Cloudflare OAuth:

```bash
cf auth login
```

Run the repository deployment script:

```bash
npm run deploy
```

The script runs the production build before `cf deploy dist`.

## Verify

After deployment:

1. Fetch `/` over HTTPS and confirm the current hashed JS and CSS assets.
2. Fetch a deep path and confirm SPA fallback returns the app.
3. Open the public site in a supported browser.
4. Exercise the behavior changed by the deployment.
5. Perform a physical print when printing invariants changed.

Do not store tokens, account IDs, generated `.cloudflare` output, or local
authentication files in the repository.
