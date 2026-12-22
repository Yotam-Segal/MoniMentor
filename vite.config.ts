import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Same as "paths" in tsconfig.json.
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '@server': fileURLToPath(new URL('./server', import.meta.url)),
    },
  },
  server: {
    port: Number(process.env.WEB_PORT) || 5173,
    proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT || 3001}` },
  },
  // The setup points the saved files at an empty folder, so a test never touches the user's records.
  test: {
    environment: 'node',
    include: ['server/**/*.test.ts'],
    setupFiles: ['server/testing.setup.ts'],
  },
});
