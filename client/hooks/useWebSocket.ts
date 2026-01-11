'use client';

import { useRef, useCallback, useEffect, useState } from 'react';

interface UseWebSocketOptions {
    url: string;
    onMessage: (data: unknown) => void;
    onConnect?: () => void;
    onDisconnect?: () => void;
    onError?: (error: Event) => void;
}

interface UseWebSocketReturn {
    isConnected: boolean;
    send: (data: unknown) => void;
    connect: () => void;
    disconnect: () => void;
}

export function useWebSocket({
    url,
    onMessage,
    onConnect,
    onDisconnect,
    onError
}: UseWebSocketOptions): UseWebSocketReturn {
    const wsRef = useRef<WebSocket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const reconnectAttempts = useRef(0);
    const maxReconnectAttempts = 5;

    const connect = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            return;
        }

        try {
            wsRef.current = new WebSocket(url);

            wsRef.current.onopen = () => {
                console.log('WebSocket connected');
                setIsConnected(true);
                reconnectAttempts.current = 0;
                onConnect?.();
            };

            wsRef.current.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    onMessage(data);
                } catch {
                    console.error('Failed to parse message:', event.data);
                }
            };

            wsRef.current.onclose = () => {
                console.log('WebSocket disconnected');
                setIsConnected(false);
                onDisconnect?.();
            };

            wsRef.current.onerror = (error) => {
                console.error('WebSocket error:', error);
                onError?.(error);
            };
        } catch (error) {
            console.error('Failed to create WebSocket:', error);
        }
    }, [url, onMessage, onConnect, onDisconnect, onError]);

    const disconnect = useCallback(() => {
        if (wsRef.current) {
            wsRef.current.close();
            wsRef.current = null;
        }
    }, []);

    const send = useCallback((data: unknown) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(data));
        } else {
            console.warn('WebSocket not connected, cannot send');
        }
    }, []);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            disconnect();
        };
    }, [disconnect]);

    return {
        isConnected,
        send,
        connect,
        disconnect
    };
}
