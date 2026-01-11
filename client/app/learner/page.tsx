'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useWebSocket } from '@/hooks/useWebSocket';
import OverlayRenderer from '@/components/OverlayRenderer';
import AudioPlayer from '@/components/AudioPlayer';

// Dynamic import for CameraCapture to avoid SSR issues
const CameraCapture = dynamic(() => import('@/components/CameraCapture'), {
    ssr: false,
    loading: () => (
        <div className="video-container">
            <div className="loading">
                <div className="spinner"></div>
                <span>Loading camera...</span>
            </div>
        </div>
    )
});

interface Lesson {
    id: string;
    title: string;
    description: string;
    steps: { step_number: number; title: string; description: string }[];
}

interface FeedbackEvent {
    text_overlays: Array<{
        text: string;
        x: number;
        y: number;
        font_size: number;
        color: string;
        background_color: string;
    }>;
    annotations: Array<{
        type: 'arrow' | 'box' | 'circle' | 'highlight';
        x: number;
        y: number;
        width?: number;
        height?: number;
        end_x?: number;
        end_y?: number;
        color: string;
        label?: string;
    }>;
    audio_text?: string;
    current_step?: number;
    total_steps?: number;
    message_type: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';  // Empty = relative, uses Next.js proxy
const WS_URL = process.env.NEXT_PUBLIC_WS_URL || (typeof window !== 'undefined' ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}` : 'ws://localhost:8000');

export default function LearnerPage() {
    const [lessons, setLessons] = useState<Lesson[]>([]);
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    const [isStreaming, setIsStreaming] = useState(false);
    const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
    const [audioEnabled, setAudioEnabled] = useState(true);
    const [sessionId] = useState(() => `session_${Date.now()}`);
    const [loadingLessons, setLoadingLessons] = useState(true);
    const [askingHelp, setAskingHelp] = useState(false);
    const [lastFrame, setLastFrame] = useState<string | null>(null);
    const [confidence] = useState(0.7); // Simulated confidence for POC

    // WebSocket connection
    const { isConnected, send, connect, disconnect } = useWebSocket({
        url: `${WS_URL}/ws/stream/${sessionId}`,
        onMessage: (data) => {
            setFeedback(data as FeedbackEvent);
        },
        onConnect: () => {
            console.log('Connected to server');
        },
        onDisconnect: () => {
            console.log('Disconnected from server');
            setIsStreaming(false);
        }
    });

    // Fetch lessons on mount
    useEffect(() => {
        async function fetchLessons() {
            try {
                const response = await fetch(`${API_URL}/api/lessons/`);
                if (response.ok) {
                    const data = await response.json();
                    setLessons(data);
                }
            } catch (err) {
                console.error('Failed to fetch lessons:', err);
            } finally {
                setLoadingLessons(false);
            }
        }
        fetchLessons();
    }, []);

    // Handle frame capture
    const handleFrame = useCallback((frameData: string) => {
        // Store for Ask for Help
        setLastFrame(frameData);

        if (isConnected && isStreaming) {
            send({
                type: 'frame',
                frame_data: frameData,
                timestamp: Date.now()
            });
        }
    }, [isConnected, isStreaming, send]);

    // Ask for Help - event-based guidance call
    const askForHelp = async () => {
        if (!lastFrame || !selectedLesson || !feedback) return;

        setAskingHelp(true);
        try {
            const currentStepIndex = feedback.current_step ?? 0;
            const stepDescription = selectedLesson.steps[currentStepIndex]?.title || 'Complete the task';

            const response = await fetch(`${API_URL}/ai/guide`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    lesson_step: currentStepIndex + 1,
                    step_description: stepDescription,
                    image: lastFrame,
                    confidence: confidence
                })
            });

            if (response.ok) {
                const data = await response.json();
                // Speak the instruction
                if (data.audio_instruction && typeof window !== 'undefined') {
                    const utterance = new SpeechSynthesisUtterance(data.audio_instruction);
                    window.speechSynthesis.speak(utterance);
                }
            }
        } catch (err) {
            console.error('Ask for help failed:', err);
        } finally {
            setAskingHelp(false);
        }
    };

    // Start session
    const startSession = () => {
        if (!selectedLesson) return;

        connect();

        // Wait for connection then start
        setTimeout(() => {
            send({
                type: 'start',
                lesson_id: selectedLesson.id
            });
            setIsStreaming(true);
        }, 500);
    };

    // Stop session
    const stopSession = () => {
        send({ type: 'stop' });
        setIsStreaming(false);
        setFeedback(null);
        disconnect();
    };

    // Toggle audio
    const toggleAudio = () => {
        setAudioEnabled(!audioEnabled);
        // Stop any current speech
        if (typeof window !== 'undefined') {
            window.speechSynthesis.cancel();
        }
    };

    return (
        <div className="page">
            {/* Navigation */}
            <nav className="nav">
                <div className="container nav-content">
                    <Link href="/" className="nav-logo">👁️ Cyclops Vision</Link>
                    <div className="nav-links">
                        <div className={`status ${isConnected ? 'status-connected' : 'status-disconnected'}`}>
                            <span className="status-dot"></span>
                            {isConnected ? 'Connected' : 'Disconnected'}
                        </div>
                    </div>
                </div>
            </nav>

            <main className="container" style={{ padding: '1.5rem', flex: 1 }}>
                {/* Lesson Selection */}
                {!isStreaming && (
                    <div style={{ marginBottom: '1.5rem' }}>
                        <h2 style={{ marginBottom: '1rem' }}>Select AI Teacher</h2>

                        {loadingLessons ? (
                            <div className="loading">
                                <div className="spinner"></div>
                                <span>Loading lessons...</span>
                            </div>
                        ) : lessons.length === 0 ? (
                            <div className="card" style={{ textAlign: 'center' }}>
                                <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                                    No lessons available yet.
                                </p>
                                <Link href="/instructor" className="btn btn-primary">
                                    Create a Lesson
                                </Link>
                            </div>
                        ) : (
                            <div style={{ display: 'grid', gap: '1rem' }}>
                                {lessons.map((lesson) => (
                                    <div
                                        key={lesson.id}
                                        className={`card lesson-card ${selectedLesson?.id === lesson.id ? 'selected' : ''}`}
                                        onClick={() => setSelectedLesson(lesson)}
                                    >
                                        <h3 style={{ marginBottom: '0.5rem' }}>{lesson.title}</h3>
                                        <p style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                            {lesson.description.slice(0, 100)}...
                                        </p>
                                        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                            {lesson.steps.length} steps
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Video Feed */}
                <div style={{ position: 'relative' }}>
                    <CameraCapture
                        onFrame={handleFrame}
                        isStreaming={isStreaming}
                        fps={2}
                    />
                    <OverlayRenderer feedback={feedback} />
                </div>

                {/* Audio Player */}
                <AudioPlayer
                    text={feedback?.audio_text || null}
                    enabled={audioEnabled && isStreaming}
                />

                {/* Controls */}
                <div className="controls-bar">
                    {!isStreaming ? (
                        <button
                            className="btn btn-primary btn-large"
                            onClick={startSession}
                            disabled={!selectedLesson}
                        >
                            🎯 Start Session
                        </button>
                    ) : (
                        <>
                            <button
                                className={`btn ${audioEnabled ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={toggleAudio}
                            >
                                {audioEnabled ? '🔊 Audio On' : '🔇 Audio Off'}
                            </button>
                            <button
                                className="btn btn-secondary"
                                onClick={askForHelp}
                                disabled={askingHelp || !lastFrame}
                                style={{ background: 'var(--accent-success)', borderColor: 'var(--accent-success)' }}
                            >
                                {askingHelp ? '⏳ Thinking...' : '🆘 Ask for Help'}
                            </button>
                            <button
                                className="btn btn-danger btn-large"
                                onClick={stopSession}
                            >
                                ⏹ End Session
                            </button>
                        </>
                    )}
                </div>

                {/* Current Step Info */}
                {isStreaming && feedback && (
                    <div className="card" style={{ marginTop: '1rem', textAlign: 'center' }}>
                        <p style={{ color: 'var(--text-secondary)' }}>
                            Step {(feedback.current_step ?? 0) + 1} of {feedback.total_steps ?? '?'}
                        </p>
                        {selectedLesson && selectedLesson.steps[feedback.current_step ?? 0] && (
                            <h3 style={{ marginTop: '0.5rem' }}>
                                {selectedLesson.steps[feedback.current_step ?? 0].title}
                            </h3>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
