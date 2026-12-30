import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative paths, so the app works at any address (GitHub Pages serves it from /repo-name/)
export default defineConfig({ base: './', plugins: [react()] });
