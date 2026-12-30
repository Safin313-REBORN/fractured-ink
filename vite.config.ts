import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three'],
          'react-r3f': ['react', 'react-dom', '@react-three/fiber', 'zustand', 'lucide-react'],
        },
      },
    },
  },
});
