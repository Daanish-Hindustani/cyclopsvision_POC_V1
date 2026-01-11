'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';

interface LessonStep {
    step_number: number;
    title: string;
    description: string;
    keywords: string[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';  // Empty = relative, uses Next.js proxy

export default function InstructorPage() {
    // Mode toggle: 'quick' for simple API, 'detailed' for existing flow
    const [mode, setMode] = useState<'quick' | 'detailed'>('quick');

    // Quick create state
    const [quickTitle, setQuickTitle] = useState('');
    const [quickSteps, setQuickSteps] = useState<string[]>(['']);

    // Detailed create state
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [steps, setSteps] = useState<LessonStep[]>([
        { step_number: 1, title: '', description: '', keywords: [] }
    ]);
    const [video, setVideo] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const addStep = () => {
        setSteps([
            ...steps,
            { step_number: steps.length + 1, title: '', description: '', keywords: [] }
        ]);
    };

    const removeStep = (index: number) => {
        if (steps.length <= 1) return;
        const newSteps = steps.filter((_, i) => i !== index);
        // Renumber steps
        setSteps(newSteps.map((s, i) => ({ ...s, step_number: i + 1 })));
    };

    const updateStep = (index: number, field: keyof LessonStep, value: string) => {
        const newSteps = [...steps];
        if (field === 'keywords') {
            newSteps[index][field] = value.split(',').map(k => k.trim()).filter(k => k);
        } else if (field === 'step_number') {
            newSteps[index][field] = parseInt(value);
        } else {
            newSteps[index][field] = value;
        }
        setSteps(newSteps);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file && file.type.startsWith('video/')) {
            setVideo(file);
        }
    };

    // Quick create helpers
    const addQuickStep = () => setQuickSteps([...quickSteps, '']);
    const removeQuickStep = (index: number) => {
        if (quickSteps.length <= 1) return;
        setQuickSteps(quickSteps.filter((_, i) => i !== index));
    };
    const updateQuickStep = (index: number, value: string) => {
        const newSteps = [...quickSteps];
        newSteps[index] = value;
        setQuickSteps(newSteps);
    };

    // Quick create submit
    const handleQuickSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);

        try {
            const response = await fetch(`${API_URL}/api/lessons/lesson`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: quickTitle,
                    steps: quickSteps.filter(s => s.trim())
                })
            });

            if (!response.ok) {
                throw new Error('Failed to create lesson');
            }

            setSuccess(true);
            setQuickTitle('');
            setQuickSteps(['']);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Detailed create submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);

        try {
            const formData = new FormData();
            formData.append('title', title);
            formData.append('description', description);
            formData.append('steps_json', JSON.stringify(steps));

            if (video) {
                formData.append('video', video);
            }

            const response = await fetch(`${API_URL}/api/lessons`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error('Failed to create lesson');
            }

            setSuccess(true);
            // Reset form
            setTitle('');
            setDescription('');
            setSteps([{ step_number: 1, title: '', description: '', keywords: [] }]);
            setVideo(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (success) {
        return (
            <div className="page">
                <nav className="nav">
                    <div className="container nav-content">
                        <Link href="/" className="nav-logo">👁️ Cyclops Vision</Link>
                    </div>
                </nav>
                <div className="container" style={{ paddingTop: '4rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>✅</div>
                    <h1>Lesson Created!</h1>
                    <p style={{ color: 'var(--text-secondary)', margin: '1rem 0 2rem' }}>
                        Your AI Teacher is ready. Learners can now select it and start learning.
                    </p>
                    <div className="hero-buttons">
                        <button
                            className="btn btn-secondary"
                            onClick={() => setSuccess(false)}
                        >
                            Create Another
                        </button>
                        <Link href="/learner" className="btn btn-primary">
                            Try as Learner
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="page">
            {/* Navigation */}
            <nav className="nav">
                <div className="container nav-content">
                    <Link href="/" className="nav-logo">👁️ Cyclops Vision</Link>
                    <div className="nav-links">
                        <Link href="/learner" className="btn btn-primary">Learner View</Link>
                    </div>
                </div>
            </nav>

            <main className="container" style={{ padding: '2rem 1.5rem' }}>
                <h1 style={{ marginBottom: '0.5rem' }}>Create AI Teacher</h1>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                    Create lessons for AI-guided learning.
                </p>

                {/* Mode Toggle */}
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
                    <button
                        type="button"
                        className={`btn ${mode === 'quick' ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setMode('quick')}
                    >
                        ⚡ Quick Create
                    </button>
                    <button
                        type="button"
                        className={`btn ${mode === 'detailed' ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setMode('detailed')}
                    >
                        📝 Detailed
                    </button>
                </div>

                {error && (
                    <div style={{
                        padding: '1rem',
                        background: 'rgba(255, 107, 53, 0.1)',
                        border: '1px solid var(--accent-warning)',
                        borderRadius: 'var(--border-radius)',
                        marginBottom: '1.5rem',
                        color: 'var(--accent-warning)'
                    }}>
                        {error}
                    </div>
                )}

                {/* Quick Create Form */}
                {mode === 'quick' && (
                    <form onSubmit={handleQuickSubmit}>
                        <div className="card" style={{ marginBottom: '1.5rem' }}>
                            <h3 style={{ marginBottom: '1rem' }}>⚡ Quick Lesson Setup</h3>

                            <div className="form-group">
                                <label className="label">Lesson Title *</label>
                                <input
                                    type="text"
                                    className="input"
                                    placeholder="e.g., Basic Pipe Tightening"
                                    value={quickTitle}
                                    onChange={(e) => setQuickTitle(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                    <label className="label" style={{ margin: 0 }}>Steps *</label>
                                    <button type="button" className="btn btn-secondary" onClick={addQuickStep} style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}>
                                        + Add Step
                                    </button>
                                </div>
                                {quickSteps.map((step, index) => (
                                    <div key={index} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                        <span style={{ color: 'var(--accent-primary)', fontWeight: 600, minWidth: '1.5rem' }}>{index + 1}.</span>
                                        <input
                                            type="text"
                                            className="input"
                                            placeholder={`Step ${index + 1} description`}
                                            value={step}
                                            onChange={(e) => updateQuickStep(index, e.target.value)}
                                            style={{ flex: 1 }}
                                        />
                                        {quickSteps.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeQuickStep(index)}
                                                style={{ background: 'none', border: 'none', color: 'var(--accent-warning)', cursor: 'pointer' }}
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary btn-large"
                            disabled={isSubmitting || !quickTitle || quickSteps.filter(s => s.trim()).length === 0}
                            style={{ width: '100%' }}
                        >
                            {isSubmitting ? (
                                <>
                                    <div className="spinner" style={{ width: 20, height: 20 }}></div>
                                    Creating...
                                </>
                            ) : (
                                '🚀 Create AI Teacher'
                            )}
                        </button>
                    </form>
                )}

                {/* Detailed Create Form */}
                {mode === 'detailed' && (
                    <form onSubmit={handleSubmit}>
                        {/* Video Upload */}
                        <div className="card" style={{ marginBottom: '1.5rem' }}>
                            <h3 style={{ marginBottom: '1rem' }}>📹 Demonstration Video</h3>
                            <div
                                className="file-upload"
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="video/*"
                                    onChange={handleFileSelect}
                                />
                                {video ? (
                                    <>
                                        <div className="file-upload-icon">🎬</div>
                                        <p style={{ fontWeight: 600 }}>{video.name}</p>
                                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                                            {(video.size / 1024 / 1024).toFixed(2)} MB
                                        </p>
                                    </>
                                ) : (
                                    <>
                                        <div className="file-upload-icon">📤</div>
                                        <p>Click to upload a video</p>
                                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                                            MP4, MOV, or WebM (optional)
                                        </p>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Lesson Details */}
                        <div className="card" style={{ marginBottom: '1.5rem' }}>
                            <h3 style={{ marginBottom: '1rem' }}>📝 Lesson Details</h3>

                            <div className="form-group">
                                <label className="label">Lesson Title *</label>
                                <input
                                    type="text"
                                    className="input"
                                    placeholder="e.g., How to Fold a Paper Airplane"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label className="label">Description *</label>
                                <textarea
                                    className="textarea"
                                    placeholder="Describe what learners will learn and any important context..."
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        {/* Steps */}
                        <div className="card" style={{ marginBottom: '1.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h3>📋 Steps</h3>
                                <button type="button" className="btn btn-secondary" onClick={addStep}>
                                    + Add Step
                                </button>
                            </div>

                            <ul className="step-list">
                                {steps.map((step, index) => (
                                    <li key={index} className="step-item">
                                        <div className="step-number">{step.step_number}</div>
                                        <div className="step-content" style={{ flex: 1 }}>
                                            <input
                                                type="text"
                                                className="input"
                                                placeholder="Step title"
                                                value={step.title}
                                                onChange={(e) => updateStep(index, 'title', e.target.value)}
                                                style={{ marginBottom: '0.5rem' }}
                                            />
                                            <textarea
                                                className="textarea"
                                                placeholder="Describe this step in detail..."
                                                value={step.description}
                                                onChange={(e) => updateStep(index, 'description', e.target.value)}
                                                style={{ minHeight: '80px' }}
                                            />
                                        </div>
                                        {steps.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeStep(index)}
                                                style={{
                                                    background: 'none',
                                                    border: 'none',
                                                    color: 'var(--accent-warning)',
                                                    cursor: 'pointer',
                                                    fontSize: '1.25rem'
                                                }}
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            className="btn btn-primary btn-large"
                            disabled={isSubmitting || !title || !description}
                            style={{ width: '100%' }}
                        >
                            {isSubmitting ? (
                                <>
                                    <div className="spinner" style={{ width: 20, height: 20 }}></div>
                                    Creating...
                                </>
                            ) : (
                                '🚀 Create AI Teacher'
                            )}
                        </button>
                    </form>
                )}
            </main>
        </div>
    );
}
