import { useState, useEffect, useRef, useCallback } from "react";
import type { TournamentState, LogosState } from "@workspace/api-client-react";

export function useWebSocket() {
  const [state, setState] = useState<TournamentState | null>(null);
  const [logos, setLogos] = useState<LogosState | null>(null);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const setStateLocally = useCallback((s: TournamentState) => {
    setState(s);
  }, []);

  useEffect(() => {
    let reconnectTimeout: ReturnType<typeof setTimeout>;
    let backoff = 1000;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/api/ws`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) return;
        setConnected(true);
        backoff = 1000;
      };

      ws.onmessage = (event) => {
        if (unmounted) return;
        try {
          const message = JSON.parse(event.data as string);
          if (message.type === "state") {
            setState(message.data as TournamentState);
          } else if (message.type === "logos") {
            setLogos(message.data as LogosState);
          }
        } catch {
          // ignore parse errors
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnected(false);
        reconnectTimeout = setTimeout(() => {
          backoff = Math.min(backoff * 1.5, 5000);
          connect();
        }, backoff);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      clearTimeout(reconnectTimeout);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return { state, logos, connected, setStateLocally };
}
