import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative base ensures assets load identically on localhost and GitHub Pages (/neuro-genealogy/)
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
  },
});
