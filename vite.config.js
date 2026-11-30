import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/moutons-de-poussiere/' : '/',
  server: { host: '127.0.0.1', port: 5178, strictPort: true },
  preview: { host: '0.0.0.0', port: 5177, strictPort: true },
});
