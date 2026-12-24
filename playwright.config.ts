import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4189";
export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  webServer: {
    command:
      "npm run dev -- --mode test --host 127.0.0.1 --port 4189 --strictPort",
    env: {
      VITE_SUPABASE_URL: "http://127.0.0.1:54321",
      VITE_SUPABASE_PUBLISHABLE_KEY: "synthetic",
      VITE_AMBAI_URL: "https://ambai.example.test/",
      VITE_PAPANASAM_URL: "https://papanasam.example.test/",
    },
    url: baseURL,
  },
});
