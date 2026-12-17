import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'english-isolated-staging-html',
    transformIndexHtml(html) {
      if (process.env.VITE_ENGLISH_STAGING !== 'true') return html;
      return html.replace("<script src='https://meet.jit.si/external_api.js'></script>", '');
    },
  }],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    hmr: {
      overlay: false, // Disable error overlay
    },
  },
  build: {
    minify: false,
    sourcemap: false,
  },
});