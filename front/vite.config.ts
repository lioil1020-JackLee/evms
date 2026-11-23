import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const target = process.env.EVMS_BACKEND_URL ?? 'http://127.0.0.1:8000';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/front_assets/' : '/',
  plugins: [react()],
  server: {
    proxy: {
      '/login': {
        target,
        bypass(request) {
          if (request.method === 'GET') return '/index.html';
        },
      },
      '/administration': target,
      '/lineBot': target,
      '/liveStatus': { target, ws: true },
      '/static': target,
      '/uploadStatic': target,
      '/downloadStatic': target,
    },
  },
}));
