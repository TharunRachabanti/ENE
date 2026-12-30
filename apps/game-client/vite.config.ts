import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
    host: true,
    strictPort: false,
    allowedHosts: true,
  },
  build: {
    target: "es2022",
    outDir: "dist",
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ["phaser"],
        },
      },
    },
  },
});
