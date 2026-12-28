import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' : fonctionne à la racine (Vercel) comme dans un sous-dossier (GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react()],
});
