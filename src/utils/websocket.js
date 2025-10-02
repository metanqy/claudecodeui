import { useState, useEffect, useRef } from 'react';
import { getApiUrl, getAbsoluteWsUrl } from '../config/api';

export function useWebSocket() {
  const [ws, setWs] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const reconnectTimeoutRef = useRef(null);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (ws) {
        ws.close();
      }
    };
  }, []); // Keep dependency array but add proper cleanup

  const connect = async () => {
    // Check if WebSocket is disabled in development mode
    if (import.meta.env.__DISABLE_WS__ === 'true') {
      console.log('WebSocket is disabled in development mode for HTTPS gateway compatibility');
      return;
    }

    try {
      // Fetch server configuration to get the correct WebSocket URL
      let wsBaseUrl;
      try {
        console.log('Fetching config from:', getApiUrl('config'));
        const configResponse = await fetch(getApiUrl('config'));

        if (!configResponse.ok) {
          throw new Error(`HTTP ${configResponse.status}: ${configResponse.statusText}`);
        }

        const config = await configResponse.json();
        wsBaseUrl = config.wsUrl;
        console.log('WebSocket config received:', wsBaseUrl);

        // If the config returns localhost but we're not on localhost, adjust the host
        if (wsBaseUrl.includes('localhost') && !window.location.hostname.includes('localhost')) {
          console.warn('Config returned localhost, adjusting for current host:', window.location.hostname);
          const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          const currentHost = window.location.hostname;
          const currentPort = window.location.port;

          // Extract the path from wsBaseUrl and reconstruct with current host
          const wsUrlPath = wsBaseUrl.replace(/^w?s?:\/\/[^\/]+/, '');
          wsBaseUrl = `${protocol}//${currentHost}:${currentPort}${wsUrlPath}`;
        }
      } catch (error) {
        console.error('Failed to fetch server config:', error);
        console.warn('Using fallback WebSocket URL based on current location');

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host;
        const wsBase = getWsUrl(''); // This returns the WS_BASE_PATH from config

        // Construct fallback URL
        wsBaseUrl = `${protocol}//${host}${wsBase}`;
        console.log('Fallback WebSocket URL:', wsBaseUrl);
      }

      // WebSocket URL using absolute URL with wsBaseUrl from config
      const wsUrl = getAbsoluteWsUrl('ws', wsBaseUrl);
      const websocket = new WebSocket(wsUrl);

      websocket.onopen = () => {
        setIsConnected(true);
        setWs(websocket);
      };

      websocket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setMessages(prev => [...prev, data]);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      websocket.onclose = () => {
        setIsConnected(false);
        setWs(null);
        
        // Attempt to reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 3000);
      };

      websocket.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

    } catch (error) {
      console.error('Error creating WebSocket connection:', error);
    }
  };

  const sendMessage = (message) => {
    if (ws && isConnected) {
      ws.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket not connected');
    }
  };

  return {
    ws,
    sendMessage,
    messages,
    isConnected
  };
}