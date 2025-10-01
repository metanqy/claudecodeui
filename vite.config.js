import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    server: {
      port: parseInt(env.VITE_PORT) || 5173,
      host: true, // Allow external connections
      proxy: {
        '/api': `http://localhost:${env.PORT || 3001}`,
        '/ws': {
          target: `ws://localhost:${env.PORT || 3001}`,
          ws: true
        },
        '/shell': {
          target: `ws://localhost:${env.PORT || 3002}`,
          ws: true
        }
      },
      // Configure allowed hosts for development
      allowedHosts: ['deltamind.woa.com', 'localhost', '21.91.39.62'],
      // Disable HMR completely to avoid WebSocket issues
      hmr: false,
      // Additional HMR client configuration
      server: {
        hmr: {
          overlay: false,
          clientPort: 5173
        }
      },
      // Ensure proper base URL handling
      preview: {
        port: 5173,
        host: '0.0.0.0'
      }
    },
    build: {
      outDir: 'dist',
      // Configure base path for production builds
      base: '/cc-ui/'
    }
  }
})