import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "nelko-label-studio",
    compatibilityDate: "2026-12-19",
    domains: ["printer.b4rry.net"],
    workersDev: false,
    previewUrls: false,
    assets: {
      notFoundHandling: "single-page-application",
    },
  },
});
