import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  // This repository is published at https://<user>.github.io/CoVay/.
  // Keep asset URLs relative to the GitHub Pages project-site path.
  base: '/CoVay/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
});
