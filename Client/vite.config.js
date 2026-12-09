import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react-vendor';
          if (/node_modules\/(framer-motion|motion-dom)\//.test(id)) return 'motion';
          if (/node_modules\/(react-markdown|remark-|rehype-|unified|micromark|mdast-|hast-|vfile|bail|trough)\//.test(id)) return 'markdown';
          if (/node_modules\/lucide-react\//.test(id)) return 'icons';
          if (/node_modules\/(socket.io-client|socket.io-parser|engine.io-client)\//.test(id)) return 'realtime';
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
});
