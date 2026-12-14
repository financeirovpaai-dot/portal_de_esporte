import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    allowedHosts: ['5cce-177-130-69-191.ngrok-free.app'],
    proxy: { '/api': 'http://localhost:4000' },
  },
});
