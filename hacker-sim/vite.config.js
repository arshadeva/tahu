import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Satu file index.html (JS + CSS inline) supaya bisa dibuka di WebView Android,
// Electron, atau langsung di browser tanpa server.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { target: 'es2019', chunkSizeWarningLimit: 2000 },
});
