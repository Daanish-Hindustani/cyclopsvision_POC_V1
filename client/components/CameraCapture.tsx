'use client';

import { useRef, useState, useEffect, useCallback } from 'react';

interface CameraCaptureProps {
    onFrame: (frameData: string) => void;
    isStreaming: boolean;
    fps?: number;
}

export default function CameraCapture({
    onFrame,
    isStreaming,
    fps = 2
}: CameraCaptureProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const [cameraState, setCameraState] = useState<'loading' | 'ready' | 'error'>('loading');
    const [error, setError] = useState<string | null>(null);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    // Initialize camera
    useEffect(() => {
        let isMounted = true;

        async function initCamera() {
            console.log('[CameraCapture] Starting camera initialization...');

            // Check if we're in a browser environment
            if (typeof window === 'undefined' || typeof navigator === 'undefined') {
                console.log('[CameraCapture] Not in browser environment');
                return;
            }

            // Check for secure context (HTTPS or localhost)
            const isSecure = window.isSecureContext ||
                window.location.hostname === 'localhost' ||
                window.location.hostname === '127.0.0.1';

            console.log('[CameraCapture] Secure context:', isSecure);

            if (!isSecure) {
                if (isMounted) {
                    setError('Camera requires HTTPS on mobile. Test on desktop at localhost:3000 or set up HTTPS.');
                    setCameraState('error');
                }
                return;
            }

            // Check if mediaDevices API is available
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                console.log('[CameraCapture] mediaDevices not available');
                if (isMounted) {
                    setError('Camera API not available. This may be due to HTTP access on mobile.');
                    setCameraState('error');
                }
                return;
            }

            console.log('[CameraCapture] Requesting camera access...');

            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: { ideal: 'environment' },
                        width: { ideal: 1280 },
                        height: { ideal: 720 }
                    },
                    audio: false
                });

                console.log('[CameraCapture] Got camera stream:', stream.id);

                if (isMounted) {
                    streamRef.current = stream;
                    setCameraState('ready');
                    console.log('[CameraCapture] Camera state set to ready');
                } else {
                    // Component unmounted, stop the stream
                    stream.getTracks().forEach(track => track.stop());
                }
            } catch (err) {
                console.error('[CameraCapture] Camera error:', err);
                if (isMounted) {
                    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
                    if (errorMessage.includes('NotAllowed') || errorMessage.includes('Permission')) {
                        setError('Camera access denied. Please enable camera permissions.');
                    } else if (errorMessage.includes('NotFound')) {
                        setError('No camera found on this device.');
                    } else if (errorMessage.includes('NotReadable') || errorMessage.includes('AbortError')) {
                        setError('Camera is in use by another app.');
                    } else {
                        setError(`Camera error: ${errorMessage}`);
                    }
                    setCameraState('error');
                }
            }
        }

        initCamera();

        // Cleanup
        return () => {
            isMounted = false;
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
                streamRef.current = null;
            }
        };
    }, []);

    // Attach stream to video element when both are ready
    useEffect(() => {
        if (cameraState === 'ready' && streamRef.current && videoRef.current) {
            console.log('[CameraCapture] Attaching stream to video element');
            videoRef.current.srcObject = streamRef.current;
        }
    }, [cameraState]);

    // Capture frames when streaming
    const captureFrame = useCallback(() => {
        if (!videoRef.current || !canvasRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) return;

        // Set canvas size
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        // Draw frame
        ctx.drawImage(video, 0, 0);

        // Convert to base64 (reduced quality for network efficiency)
        const frameData = canvas.toDataURL('image/jpeg', 0.6);
        onFrame(frameData);
    }, [onFrame]);

    // Start/stop frame capture based on streaming state
    useEffect(() => {
        if (isStreaming && cameraState === 'ready') {
            intervalRef.current = setInterval(captureFrame, 1000 / fps);
        } else {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
                intervalRef.current = null;
            }
        }

        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
            }
        };
    }, [isStreaming, cameraState, fps, captureFrame]);

    if (cameraState === 'loading') {
        return (
            <div className="video-container">
                <div className="loading" style={{ flexDirection: 'column', gap: '1rem', padding: '2rem' }}>
                    <div className="spinner"></div>
                    <span>Waiting for camera permission...</span>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', textAlign: 'center' }}>
                        Please allow camera access when prompted.
                    </p>
                </div>
            </div>
        );
    }

    if (cameraState === 'error') {
        return (
            <div className="video-container">
                <div className="loading" style={{ flexDirection: 'column', gap: '1rem' }}>
                    <span style={{ fontSize: '3rem' }}>📷</span>
                    <p style={{ color: 'var(--accent-warning)', textAlign: 'center', padding: '0 1rem' }}>
                        {error || 'Camera access required'}
                    </p>
                    <button
                        className="btn btn-primary"
                        onClick={() => window.location.reload()}
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className={`video-container ${isStreaming ? 'active' : ''}`}>
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ transform: 'scaleX(-1)' }}
            />
            <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>
    );
}
