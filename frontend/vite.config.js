import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
var apiTarget = process.env.VITE_API_PROXY_TARGET || 'http://localhost:4000';
export default defineConfig({
    plugins: [react()],
    resolve: { alias: { '@': '/src' } },
    server: {
        port: 5173,
        proxy: {
            '/api': { target: apiTarget, changeOrigin: true },
            '/socket.io': { target: apiTarget, changeOrigin: true, ws: true },
        },
    },
});
