import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

function versionManifestPlugin() {
  return {
    name: 'done-version-manifest',
    closeBundle() {
      writeFileSync(resolve('dist', 'version.json'), JSON.stringify({ version: pkg.version }));
    },
  };
}

// base './' : fonctionne à la racine (Vercel) comme dans un sous-dossier (GitHub Pages).
export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react(), versionManifestPlugin()],
  test: {
    environment: 'node',
  },
});
