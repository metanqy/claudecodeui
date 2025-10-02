/**
 * API Configuration
 * Handles dynamic path configuration for different deployment environments
 */

// Configuration validation for frontend
function validateClientPath(path, name) {
  if (path && typeof path === 'string' && !path.startsWith('/')) {
    console.warn(`⚠️  ${name} should start with /: ${path}`);
  }
  return path || '';
}

// Get configuration from Vite's define constants or environment variables with validation
export const API_BASE = validateClientPath(
  typeof __API_BASE_PATH__ !== 'undefined' ? __API_BASE_PATH__ : '/api',
  'API_BASE'
);
export const WS_BASE = validateClientPath(
  typeof __WS_BASE_PATH__ !== 'undefined' ? __WS_BASE_PATH__ : '',
  'WS_BASE'
);
export const BASE_PATH = validateClientPath(
  typeof __BASE_PATH__ !== 'undefined' ? __BASE_PATH__ : '/',
  'BASE_PATH'
);

// Helper function to construct full API URLs
export const getApiUrl = (endpoint) => {
  // Input validation
  if (!endpoint || typeof endpoint !== 'string') {
    console.warn('⚠️  Invalid endpoint provided to getApiUrl:', endpoint);
    return API_BASE;
  }

  // Remove leading slash if present to avoid double slashes
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
  return `${API_BASE}/${cleanEndpoint}`;
};

// Helper function to construct WebSocket URLs (relative path)
export const getWsUrl = (path = '') => {
  if (typeof path !== 'string') {
    console.warn('⚠️  Invalid path provided to getWsUrl:', path);
    return WS_BASE || '';
  }

  // Remove leading slash to avoid double slashes
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  const base = WS_BASE || '';

  // Return base path + clean path, ensuring no double slashes
  if (!cleanPath) return base;
  return base ? `${base}/${cleanPath}` : `/${cleanPath}`;
};

// Helper function to construct absolute WebSocket URLs
export const getAbsoluteWsUrl = (path = '', wsBaseUrl = null) => {
  if (wsBaseUrl) {
    // wsBaseUrl already contains WS_BASE_PATH from server config
    // We only need to append the actual path (like 'ws' or 'shell')
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    return `${wsBaseUrl}/${cleanPath}`;
  }

  // Fallback to current window location when no wsBaseUrl provided
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const basePath = getWsUrl(''); // This returns the WS_BASE_PATH
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;

  // Avoid double slashes by ensuring proper path joining
  if (basePath) {
    return `${protocol}//${host}${basePath}/${cleanPath}`;
  } else {
    return `${protocol}//${host}/${cleanPath}`;
  }
};

// Enhanced logging in development
if (import.meta.env.DEV) {
  console.log('🔧 Frontend API Configuration:');
  console.log(`  Base Path: ${BASE_PATH}`);
  console.log(`  API Base: ${API_BASE}`);
  console.log(`  WebSocket Base: ${WS_BASE}`);

  // Validate configuration consistency
  if (BASE_PATH && BASE_PATH !== '/' && API_BASE === '/api') {
    console.warn('⚠️  Using default API path /api with custom base path. Consider updating API_BASE_PATH.');
  }
}

export default {
  API_BASE,
  WS_BASE,
  BASE_PATH,
  getApiUrl,
  getWsUrl
};