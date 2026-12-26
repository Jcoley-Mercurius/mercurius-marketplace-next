import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({ ...base, reporter: [["line"]], outputDir: "/tmp/claude-0/s/564461101657/scratchpad/pw-results",
  use: { ...base.use, trace: "off", launchOptions: { executablePath: "/opt/pw-browsers/chromium" } } });
