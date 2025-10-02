import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Disable version check and package.json requests for HTTPS gateway compatibility
if (typeof window !== 'undefined') {
  // Override fetch to block package.json requests
  const originalFetch = window.fetch;
  window.fetch = function(url, options) {
    if (typeof url === 'string' && url.includes('package.json')) {
      return Promise.resolve(new Response('{}', {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }));
    }
    return originalFetch.apply(this, arguments);
  };

  // Completely disable WebSocket connections
  const originalWebSocket = window.WebSocket;
  window.WebSocket = function(url, protocols) {
    console.log('WebSocket connection blocked for HTTPS gateway compatibility:', url);
    // Return a dummy WebSocket that never connects
    return {
      readyState: 3, // CLOSED
      close: () => {},
      send: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      onopen: null,
      onclose: null,
      onmessage: null,
      onerror: null
    };
  };

  // Also disable the WebSocket constructor in other contexts
  if (typeof window !== 'undefined' && window.webkitWebSocket) {
    window.webkitWebSocket = window.WebSocket;
  }

  // Disable version checking modules
  window.addEventListener('load', () => {
    console.log('Version check, package.json requests, and WebSocket connections disabled for HTTPS gateway compatibility');
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)