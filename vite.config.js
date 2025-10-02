import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, process.cwd(), '')

  // Get base path from environment, default to '/'
  const basePath = env.VITE_BASE_PATH || '/'

  // API base path logic: use API_BASE_PATH if set, otherwise derive from base path
  // Keep consistent with server logic - default to /api unless explicitly set
  const apiBasePath = env.API_BASE_PATH || '/api'

  // WebSocket base paths
  const wsBasePath = env.WS_BASE_PATH ? `${env.WS_BASE_PATH}/ws` : '/ws'
  const shellBasePath = env.WS_BASE_PATH ? `${env.WS_BASE_PATH}/shell` : '/shell'

  console.log(`🚀 Vite config - Base path: ${basePath}`)
  console.log(`🔗 API proxy: ${apiBasePath}`)
  console.log(`🌐 WebSocket proxy: ${wsBasePath}, ${shellBasePath}`)

  return {
    plugins: [
      react({
        // Disable React Refresh to avoid mixed content issues with HTTPS
        fastRefresh: false
      })
    ],
    // Explicitly set root directory
    root: process.cwd(),
    publicDir: 'public',
    server: {
      port: parseInt(env.VITE_PORT) || 5173,
      host: '0.0.0.0', // Listen on all interfaces
      proxy: {
        // Proxy API requests to backend server with path rewriting
        [apiBasePath]: {
          target: `//localhost:${env.PORT || 3001}`, // Protocol-relative URL
          changeOrigin: true,
          secure: false,
          // Rewrite to match server-side API routes
          rewrite: (path) => {
            if (apiBasePath === '/api') {
              return path; // No rewrite needed for default /api
            }
            // Strip the custom API base path to match server's /api routes
            return path.replace(new RegExp(`^${apiBasePath}`), '/api');
          }
        },
        // Proxy WebSocket connections for chat
        [wsBasePath]: {
          target: `//localhost:${env.PORT || 3001}`, // Protocol-relative URL
          ws: true,
          changeOrigin: true,
          secure: false,
          // Rewrite to match server-side WebSocket routes
          rewrite: (path) => {
            if (wsBasePath === '/ws') {
              return path; // No rewrite needed for default /ws
            }
            // Strip the custom WS base path to match server's /ws route
            return path.replace(new RegExp(`^${wsBasePath}`), '/ws');
          }
        },
        // Proxy WebSocket connections for shell
        [shellBasePath]: {
          target: `//localhost:${env.PORT || 3001}`, // Protocol-relative URL
          ws: true,
          changeOrigin: true,
          secure: false,
          // Rewrite to match server-side WebSocket routes
          rewrite: (path) => {
            if (shellBasePath === '/shell') {
              return path; // No rewrite needed for default /shell
            }
            // Strip the custom WS base path to match server's /shell route
            return path.replace(new RegExp(`^${shellBasePath}`), '/shell');
          }
        }
      },
      // Configure allowed hosts for development - accept any host for HTTPS gateway compatibility
      allowedHosts: true,
      // Completely disable HMR and all WebSocket connections
      hmr: false,
      ws: false,
      // Additional WebSocket disabling options
      watch: {
        usePolling: false,
        interval: 0
      },
      // Disable all development features that might initiate WebSocket connections
      fs: {
        strict: false
      },
      // Additional WebSocket prevention
      appType: 'spa', // Treat as SPA to avoid additional WebSocket connections
      // Ensure proper base URL handling
      preview: {
        port: 5173,
        host: '0.0.0.0'
      },
      // Handle CORS
      cors: true
    },
    build: {
      outDir: 'dist',
      // Configure base path for builds based on environment
      base: basePath
    },
    // Configure middleware to handle package.json requests and disable WebSocket
    configureServer: async (server) => {
      // Import fs and path
      const fs = await import('fs');
      const path = await import('path');

      // Pre-hook before Vite's middleware to intercept package.json
      server.httpServer?.once('listening', () => {
        // Insert our middleware at the beginning
        const originalListeners = server.httpServer.listeners('request');
        server.httpServer.removeAllListeners('request');

        server.httpServer.on('request', (req, res) => {
          const url = req.url;

          // Handle package.json requests
          if (url === '/package.json' || url === '/cc-ui/package.json') {
            if (req.method === 'GET') {
              res.setHeader('Content-Type', 'application/json');
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
              res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

              const packageJsonPath = path.resolve(process.cwd(), 'package.json');

              try {
                const packageJsonContent = fs.readFileSync(packageJsonPath, 'utf8');
                res.end(packageJsonContent);
                return;
              } catch (error) {
                res.end(JSON.stringify({
                  "name": "@siteboon/claude-code-ui",
                  "version": "1.8.10",
                  "type": "module",
                  "main": "server/index.js",
                  "exports": {
                    ".": "./server/index.js"
                  }
                }));
                return;
              }
            }
          }

          // Handle manifest.json requests
          if (url === '/manifest.json' || url === '/cc-ui/manifest.json') {
            if (req.method === 'GET') {
              res.setHeader('Content-Type', 'application/json');
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
              res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

              const manifestJsonPath = path.resolve(process.cwd(), 'public/manifest.json');

              try {
                const manifestJsonContent = fs.readFileSync(manifestJsonPath, 'utf8');
                res.end(manifestJsonContent);
                return;
              } catch (error) {
                // Continue to next handler
              }
            }
          }

          // Handle OPTIONS requests
          if (req.method === 'OPTIONS') {
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
            res.writeHead(200);
            res.end();
            return;
          }

          // Continue with original handlers
          originalListeners.forEach(listener => {
            listener.call(server.httpServer, req, res);
          });
        });
      });

      // Handle manifest.json requests with CORS headers
      server.middlewares.use((req, res, next) => {
        const url = req.url;
        if (url === '/manifest.json' || url === '/cc-ui/manifest.json') {
          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

            const manifestJsonPath = path.resolve(process.cwd(), 'public/manifest.json');

            try {
              const manifestJsonContent = fs.readFileSync(manifestJsonPath, 'utf8');
              res.end(manifestJsonContent);
              return;
            } catch (error) {
              next();
              return;
            }
          }
        }
        next();
      });

      // Handle OPTIONS requests for CORS
      server.middlewares.use((req, res, next) => {
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
          res.writeHead(200);
          res.end();
          return;
        }
        next();
      });

      // Completely disable WebSocket server
      const originalWsServer = server.ws;
      server.ws = null;
      delete server.ws;

      // Disable WebSocket upgrade on the HTTP server
      if (server.httpServer) {
        server.httpServer.removeAllListeners('upgrade');
        server.httpServer.on('upgrade', (request, socket, head) => {
          // Reject all WebSocket upgrade requests immediately
          socket.destroy();
        });
      }
    },
    // Define global constants for the application
    define: {
      __API_BASE_PATH__: JSON.stringify(apiBasePath),
      __WS_BASE_PATH__: JSON.stringify(env.WS_BASE_PATH || (basePath === '/' ? '' : basePath)),
      __BASE_PATH__: JSON.stringify(basePath),
      __DISABLE_WS__: JSON.stringify('true'), // Disable WebSocket in development
      __DEV_MODE__: JSON.stringify(mode === 'development')
    }
  }
})