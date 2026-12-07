// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";

export default defineConfig({
  output: "static",
  base: process.env.BASE_PATH ?? "/",
  site: process.env.SITE_URL || undefined,
  integrations: [react()],
  server: { host: "127.0.0.1", port: 8766 },
  devToolbar: { enabled: false },
});
