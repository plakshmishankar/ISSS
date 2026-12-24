import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  if (command === "build" && mode === "production") {
    const ref = env.ISSS_PRODUCTION_PROJECT_REF;
    if (
      !ref ||
      !/^[a-z]{20}$/.test(ref) ||
      ref === "seazofttgbqqbvtkcykr" ||
      env.VITE_SUPABASE_URL !== `https://${ref}.supabase.co` ||
      !env.VITE_SUPABASE_PUBLISHABLE_KEY
    ) {
      throw new Error(
        "Production build requires an explicit separate ISSS_PRODUCTION_PROJECT_REF and matching public configuration; development fallback is forbidden.",
      );
    }
  }
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";
  if (
    key.startsWith("sb_secret_") ||
    (key.split(".").length === 3 &&
      JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString())
        .role !== "anon")
  )
    throw new Error(
      "Only public anon/publishable keys may enter a browser build",
    );
  return {
    plugins: [react()],
    test: { include: ["src/**/*.test.ts"] },
  };
});
