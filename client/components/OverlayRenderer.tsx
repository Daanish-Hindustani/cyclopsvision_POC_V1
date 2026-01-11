'use client';

interface TextOverlay {
    text: string;
    x: number;
    y: number;
    font_size: number;
    color: string;
    background_color: string;
}

interface Annotation {
    type: 'arrow' | 'box' | 'circle' | 'highlight';
    x: number;
    y: number;
    width?: number;
    height?: number;
    end_x?: number;
    end_y?: number;
    color: string;
    label?: string;
}

interface FeedbackEvent {
    text_overlays: TextOverlay[];
    annotations: Annotation[];
    audio_text?: string;
    current_step?: number;
    total_steps?: number;
    message_type: string;
}

interface OverlayRendererProps {
    feedback: FeedbackEvent | null;
}

export default function OverlayRenderer({ feedback }: OverlayRendererProps) {
    if (!feedback) return null;

    return (
        <div className="overlay-layer">
            {/* Text Overlays */}
            {feedback.text_overlays.map((overlay, idx) => (
                <div
                    key={`text-${idx}`}
                    className="text-overlay"
                    style={{
                        left: `${overlay.x * 100}%`,
                        top: `${overlay.y * 100}%`,
                        fontSize: `${overlay.font_size}px`,
                        color: overlay.color,
                        backgroundColor: overlay.background_color
                    }}
                >
                    {overlay.text}
                </div>
            ))}

            {/* Annotations */}
            {feedback.annotations.map((ann, idx) => {
                const style: React.CSSProperties = {
                    left: `${ann.x * 100}%`,
                    top: `${ann.y * 100}%`,
                    borderColor: ann.color
                };

                if (ann.width && ann.height) {
                    style.width = `${ann.width * 100}%`;
                    style.height = `${ann.height * 100}%`;
                }

                let className = 'annotation ';
                switch (ann.type) {
                    case 'arrow':
                        className += 'annotation-arrow';
                        style.width = '20px';
                        style.height = '20px';
                        break;
                    case 'box':
                        className += 'annotation-box';
                        break;
                    case 'circle':
                        className += 'annotation-circle';
                        break;
                    case 'highlight':
                        className += 'annotation-box';
                        style.backgroundColor = ann.color + '33'; // Add transparency
                        break;
                }

                return (
                    <div
                        key={`ann-${idx}`}
                        className={className}
                        style={style}
                    />
                );
            })}
        </div>
    );
}
