import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Relative paths, so the app works at any address (GitHub Pages serves it from /repo-name/)
export default defineConfig({ base: './', plugins: [react()], test: { include: ['tests/**/*.test.ts'] } });
