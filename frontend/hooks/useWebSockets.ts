import { useEffect, useRef, useState } from "react";

export interface WebSocketMessage {
  type: string;
  [key: string]: any;
}

export function useWebSockets(token: string | null, onMessageReceived: (msg: WebSocketMessage) => void) {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!token) {
      if (socketRef.current) {
        socketRef.current.close();
      }
      return;
    }

    // Decode tenant_id from token payload without importing full libraries (split base64)
    let tenantId = 1;  # Default fallback
    try {
      const parts = token.split(".");
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1]));
        if (payload.tenant_id) {
          tenantId = payload.tenant_id;
        }
      }
    } catch (e) {
      console.warn("Failed to parse token payload for WebSocket scoping:", e);
    }

    function connect() {
      // Connect to FastAPI ws port (fall back to localhost)
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = "localhost:8000"; // Dev API server
      const wsUrl = `${protocol}//${host}/api/ws/${tenantId}`;
      
      console.log(`Connecting to WebSocket: ${wsUrl}`);
      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        console.log("WebSocket connection established successfully.");
        setConnected(true);
      };

      socket.onmessage = (event) => {
        try {
          const payload: WebSocketMessage = JSON.parse(event.data);
          onMessageReceived(payload);
        } catch (e) {
          console.error("Failed to parse WebSocket message:", e);
        }
      };

      socket.onclose = (e) => {
        console.warn("WebSocket closed. Scheduling reconnection attempt in 3s...", e);
        setConnected(false);
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 3000);
      };

      socket.onerror = (err) => {
        console.error("WebSocket encountered an error:", err);
        socket.close();
      };
    }

    connect();

    return () => {
      if (socketRef.current) {
        socketRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [token, onMessageReceived]);

  return { connected };
}
