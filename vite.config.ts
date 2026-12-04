import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const useMock =
    env.VITE_USE_MOCK ?? (mode === "development" ? "true" : "false");

  return {
    plugins: [react()],
    define: {
      "import.meta.env.VITE_USE_MOCK": JSON.stringify(useMock),
    },
  };
});
