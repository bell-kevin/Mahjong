import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative asset paths, so the same build works at
// bell-kevin.github.io/Mahjong/ or at the root of any domain.
export default defineConfig({
  plugins: [react()],
  base: './',
});
