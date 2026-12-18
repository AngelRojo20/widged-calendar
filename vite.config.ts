import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const DEV_SERVER_PORT = 1420;
const HMR_PORT = 1421;
const TAURI_DEV_HOST = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: DEV_SERVER_PORT,
    strictPort: true,
    host: TAURI_DEV_HOST || false,
    hmr: TAURI_DEV_HOST
      ? {
          protocol: 'ws',
          host: TAURI_DEV_HOST,
          port: HMR_PORT,
        }
      : undefined,
    watch: {
      // Evita que Vite observe los archivos de compilación de Rust
      ignored: ['**/src-tauri/**'],
    },
  },
});
