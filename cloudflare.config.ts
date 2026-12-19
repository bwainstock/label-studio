import { defineConfig } from "cf/config";

export default defineConfig(({ isPreview }) => ({
  worker: {
    name: "nelko-label-studio",
    compatibilityDate: "2026-12-19",
    domains: isPreview ? [] : ["printer.b4rry.net"],
    workersDev: false,
    previewUrls: true,
    assets: {
      notFoundHandling: "single-page-application",
    },
  },
}));
