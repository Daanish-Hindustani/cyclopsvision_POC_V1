"""
Lessons Router
Handles lesson creation and management
"""
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from typing import List, Optional
import os
import uuid
import json
import aiofiles
import asyncio

from models.schemas import Lesson, LessonCreate, LessonStep, SimpleLesson, SimpleLessonCreate
from services.ai_teacher import ai_teacher
from services.vision_processor import vision_processor
from services.step_generator import step_generator

router = APIRouter(prefix="/api/lessons", tags=["lessons"])

# Upload directory
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.post("/", response_model=Lesson)
async def create_lesson(
    title: str = Form(...),
    description: str = Form(...),
    steps_json: str = Form("[]"),
    video: Optional[UploadFile] = File(None)
):
    """
    Create a new lesson with optional video upload.
    If no steps provided, AI will auto-generate them from the description.
    """
    # Parse manual steps if provided
    manual_steps = []
    try:
        steps_data = json.loads(steps_json)
        manual_steps = [LessonStep(**s) for s in steps_data]
    except (json.JSONDecodeError, TypeError):
        pass
    
    # Generate lesson ID
    lesson_id = str(uuid.uuid4())
    lesson_dir = os.path.join(UPLOAD_DIR, lesson_id)
    os.makedirs(lesson_dir, exist_ok=True)
    
    video_path = None
    keyframes = []
    
    # Save video if provided
    if video:
        video_path = os.path.join(lesson_dir, video.filename)
        async with aiofiles.open(video_path, "wb") as f:
            content = await video.read()
            await f.write(content)
        
        # Extract keyframes
        try:
            keyframes_dir = os.path.join(lesson_dir, "keyframes")
            keyframes = vision_processor.extract_keyframes(
                video_path, 
                keyframes_dir,
                max_frames=10
            )
        except Exception as e:
            print(f"Warning: Could not extract keyframes: {e}")
    
    # Auto-generate steps if none provided
    if not manual_steps:
        print(f"[Lessons] Auto-generating steps for: {title}")
        steps = await asyncio.to_thread(
            step_generator.generate_steps_from_description,
            title, 
            description
        )
    else:
        steps = manual_steps
    
    # Create lesson
    lesson = Lesson(
        id=lesson_id,
        title=title,
        description=description,
        steps=steps,
        video_path=video_path,
        keyframes=keyframes
    )
    
    # Register with AI teacher
    ai_teacher.register_lesson(lesson)
    
    # Save lesson metadata
    metadata_path = os.path.join(lesson_dir, "lesson.json")
    async with aiofiles.open(metadata_path, "w") as f:
        await f.write(lesson.model_dump_json(indent=2))
    
    print(f"[Lessons] Created lesson '{title}' with {len(steps)} steps")
    return lesson


@router.get("/", response_model=List[Lesson])
async def list_lessons():
    """Get all available lessons"""
    return ai_teacher.get_all_lessons()


@router.get("/{lesson_id}", response_model=Lesson)
async def get_lesson(lesson_id: str):
    """Get a specific lesson by ID"""
    lesson = ai_teacher.get_lesson(lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson


@router.delete("/{lesson_id}")
async def delete_lesson(lesson_id: str):
    """Delete a lesson"""
    lesson = ai_teacher.get_lesson(lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    # Remove from AI teacher
    if lesson_id in ai_teacher.lessons:
        del ai_teacher.lessons[lesson_id]
    
    # Clean up files
    lesson_dir = os.path.join(UPLOAD_DIR, lesson_id)
    if os.path.exists(lesson_dir):
        import shutil
        shutil.rmtree(lesson_dir)
    
    return {"status": "deleted", "lesson_id": lesson_id}


# ============================================
# Simplified API (POC Spec v2)
# ============================================

@router.post("/lesson", response_model=SimpleLesson)
async def create_simple_lesson(lesson_data: SimpleLessonCreate):
    """
    Create a lesson with simplified schema.
    
    POST /lesson
    {
      "title": "Basic Pipe Tightening",
      "steps": ["Pick up wrench", "Attach to pipe", "Tighten clockwise"]
    }
    """
    lesson_id = str(uuid.uuid4())
    
    # Store as simple lesson
    simple_lesson = SimpleLesson(
        id=lesson_id,
        title=lesson_data.title,
        steps=lesson_data.steps
    )
    
    # Also create full Lesson for compatibility with AI teacher
    full_steps = [
        LessonStep(
            step_number=i,
            title=step,
            description=step
        )
        for i, step in enumerate(lesson_data.steps)
    ]
    
    full_lesson = Lesson(
        id=lesson_id,
        title=lesson_data.title,
        description=f"Lesson: {lesson_data.title}",
        steps=full_steps
    )
    
    # Register with AI teacher for streaming sessions
    ai_teacher.register_lesson(full_lesson)
    
    print(f"[Lessons] Created simple lesson '{lesson_data.title}' with {len(lesson_data.steps)} steps")
    return simple_lesson

