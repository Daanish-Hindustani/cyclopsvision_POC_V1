'use client';

import { useRef, useCallback, useEffect } from 'react';

interface AudioPlayerProps {
    text: string | null;
    enabled: boolean;
}

export default function AudioPlayer({ text, enabled }: AudioPlayerProps) {
    const lastSpokenRef = useRef<string | null>(null);
    const synthRef = useRef<SpeechSynthesis | null>(null);

    // Initialize speech synthesis
    useEffect(() => {
        if (typeof window !== 'undefined') {
            synthRef.current = window.speechSynthesis;
        }
    }, []);

    const speak = useCallback((textToSpeak: string) => {
        if (!synthRef.current || !enabled) return;

        // Don't repeat the same text
        if (textToSpeak === lastSpokenRef.current) return;
        lastSpokenRef.current = textToSpeak;

        // Cancel any ongoing speech
        synthRef.current.cancel();

        // Create utterance
        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        utterance.rate = 0.9;
        utterance.pitch = 1;
        utterance.volume = 1;

        // Try to use a good English voice
        const voices = synthRef.current.getVoices();
        const preferredVoice = voices.find(v =>
            v.lang.startsWith('en') && (v.name.includes('Samantha') || v.name.includes('Karen'))
        ) || voices.find(v => v.lang.startsWith('en'));

        if (preferredVoice) {
            utterance.voice = preferredVoice;
        }

        synthRef.current.speak(utterance);
    }, [enabled]);

    // Speak when text changes
    useEffect(() => {
        if (text && enabled) {
            speak(text);
        }
    }, [text, enabled, speak]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            synthRef.current?.cancel();
        };
    }, []);

    // This is a headless component - no UI
    return null;
}
