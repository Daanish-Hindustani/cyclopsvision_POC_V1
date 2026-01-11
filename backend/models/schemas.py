"""
Pydantic models for Cyclops Vision API
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from enum import Enum
from datetime import datetime
import uuid


class AnnotationType(str, Enum):
    ARROW = "arrow"
    BOX = "box"
    HIGHLIGHT = "highlight"
    CIRCLE = "circle"


class LessonStep(BaseModel):
    """A single step in a lesson"""
    step_number: int
    title: str
    description: str
    keywords: List[str] = []


class LessonCreate(BaseModel):
    """Request model for creating a lesson"""
    title: str
    description: str
    steps: List[LessonStep] = []


class Lesson(BaseModel):
    """Full lesson model"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    steps: List[LessonStep] = []
    video_path: Optional[str] = None
    keyframes: List[str] = []  # Paths to extracted keyframes
    created_at: datetime = Field(default_factory=datetime.now)


class Annotation(BaseModel):
    """A 2D annotation to render on screen"""
    type: AnnotationType
    x: float  # 0-1 normalized
    y: float  # 0-1 normalized
    width: Optional[float] = None  # For boxes
    height: Optional[float] = None
    end_x: Optional[float] = None  # For arrows
    end_y: Optional[float] = None
    color: str = "#00FF00"
    label: Optional[str] = None


class TextOverlay(BaseModel):
    """Text to display on screen"""
    text: str
    x: float = 0.5  # Center by default
    y: float = 0.1  # Top by default
    font_size: int = 24
    color: str = "#FFFFFF"
    background_color: str = "rgba(0,0,0,0.7)"


class FeedbackEvent(BaseModel):
    """Feedback sent to client"""
    text_overlays: List[TextOverlay] = []
    annotations: List[Annotation] = []
    audio_text: Optional[str] = None  # Text for TTS
    current_step: Optional[int] = None
    total_steps: Optional[int] = None
    message_type: str = "feedback"  # feedback, error, info


class StreamMessage(BaseModel):
    """Message from client stream"""
    type: str  # "frame", "start", "stop"
    lesson_id: Optional[str] = None
    frame_data: Optional[str] = None  # Base64 encoded image
    timestamp: Optional[float] = None


class SessionState(BaseModel):
    """State for an active learning session"""
    session_id: str
    lesson_id: str
    current_step: int = 0
    started_at: datetime = Field(default_factory=datetime.now)
    last_feedback: Optional[str] = None
    frame_count: int = 0


# ============================================
# Simplified API Models (POC Spec v2)
# ============================================

class SimpleLessonCreate(BaseModel):
    """Simplified lesson creation - just title and steps"""
    title: str
    steps: List[str]


class SimpleLesson(BaseModel):
    """Simplified lesson response"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    steps: List[str]
    created_at: datetime = Field(default_factory=datetime.now)


class AIGuideRequest(BaseModel):
    """Request for AI guidance on a single frame"""
    lesson_step: int
    step_description: str
    image: str  # base64 encoded
    confidence: float = Field(ge=0.0, le=1.0)


class AIGuideResponse(BaseModel):
    """Response from AI guidance"""
    audio_instruction: str
    overlay_image: Optional[str] = None  # base64 encoded or null
