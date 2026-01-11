"""
AI Teacher Service - Structured Teaching Flow
Recites steps, waits for completion, corrects mistakes, then advances
"""
import ollama
from PIL import Image
import io
import json
from typing import Optional, List, Dict
import asyncio
from datetime import datetime
from enum import Enum

from models.schemas import (
    Lesson, FeedbackEvent, TextOverlay, Annotation, 
    AnnotationType, SessionState
)
from services.vision_processor import vision_processor
from services.tts_service import tts_service


class TeachingState(str, Enum):
    """Current state in the teaching flow"""
    ANNOUNCING = "announcing"      # Reciting current step to user
    OBSERVING = "observing"        # Watching user attempt the step
    CORRECTING = "correcting"      # User made a mistake, providing correction
    COMPLETED = "completed"        # Step completed, about to advance


class AITeacher:
    """
    Structured AI Teacher:
    1. Announces current step
    2. Observes user attempting it
    3. Corrects if they do it wrong
    4. Advances when step is complete
    """
    
    def __init__(self):
        self.model_name = 'llava:7b'
        print(f"[AITeacher] Using local model: {self.model_name}")
        
        # Session storage
        self.sessions: Dict[str, SessionState] = {}
        self.lessons: Dict[str, Lesson] = {}
        
        # Teaching state per session
        self.teaching_state: Dict[str, TeachingState] = {}
        self.step_announced: Dict[str, bool] = {}  # Has current step been announced?
        self.correction_given: Dict[str, bool] = {}  # Was correction given this attempt?
        
        # Rate limiting
        self.last_analysis_time: Dict[str, float] = {}
        self.min_analysis_interval = 4.0  # Check every 4 seconds
        
        # Minimum time on step before allowing completion
        self.step_start_time: Dict[str, float] = {}
        self.min_step_duration = 10.0  # At least 10 seconds on each step
        
        # Cooldowns
        self.last_speech_time: Dict[str, float] = {}
        self.min_speech_interval = 6.0  # Min 6 seconds between speech
    
    def register_lesson(self, lesson: Lesson):
        self.lessons[lesson.id] = lesson
    
    def get_lesson(self, lesson_id: str) -> Optional[Lesson]:
        return self.lessons.get(lesson_id)
    
    def get_all_lessons(self) -> List[Lesson]:
        return list(self.lessons.values())
    
    def start_session(self, session_id: str, lesson_id: str) -> SessionState:
        if lesson_id not in self.lessons:
            raise ValueError(f"Lesson {lesson_id} not found")
        
        session = SessionState(
            session_id=session_id,
            lesson_id=lesson_id,
            current_step=0
        )
        self.sessions[session_id] = session
        
        # Initialize teaching state - start by announcing first step
        self.teaching_state[session_id] = TeachingState.ANNOUNCING
        self.step_announced[session_id] = False
        self.correction_given[session_id] = False
        self.step_start_time[session_id] = datetime.now().timestamp()
        
        return session
    
    def end_session(self, session_id: str):
        for store in [self.sessions, self.teaching_state, self.step_announced, 
                      self.correction_given, self.last_analysis_time, self.last_speech_time]:
            if session_id in store:
                del store[session_id]
    
    async def analyze_frame(
        self, 
        session_id: str, 
        frame_base64: str
    ) -> Optional[FeedbackEvent]:
        """
        Structured teaching flow:
        1. If step not announced -> announce it
        2. If observing -> check if done or needs correction
        3. If correcting -> wait then return to observing
        4. If completed -> move to next step
        """
        session = self.sessions.get(session_id)
        if not session:
            return None
        
        lesson = self.lessons.get(session.lesson_id)
        if not lesson or not lesson.steps:
            return None
        
        now = datetime.now().timestamp()
        state = self.teaching_state.get(session_id, TeachingState.ANNOUNCING)
        
        # Get current step
        if session.current_step >= len(lesson.steps):
            # Lesson complete!
            return self._create_completion_feedback(lesson)
        
        current_step = lesson.steps[session.current_step]
        
        # STATE: ANNOUNCING - Recite the step to user
        if state == TeachingState.ANNOUNCING and not self.step_announced.get(session_id, False):
            self.step_announced[session_id] = True
            self.teaching_state[session_id] = TeachingState.OBSERVING
            self.last_speech_time[session_id] = now
            
            announcement = f"Step {session.current_step + 1}: {current_step.title}"
            if current_step.description:
                announcement += f". {current_step.description}"
            
            return FeedbackEvent(
                text_overlays=[
                    TextOverlay(
                        text=f"Step {session.current_step + 1}/{len(lesson.steps)}: {current_step.title}",
                        x=0.5, y=0.15, font_size=20, color="#00FF00",
                        background_color="rgba(0,0,0,0.85)"
                    ),
                    TextOverlay(
                        text="Listening...",
                        x=0.5, y=0.88, font_size=16, color="#888888",
                        background_color="rgba(0,0,0,0.6)"
                    )
                ],
                annotations=[],
                audio_text=announcement,
                current_step=session.current_step,
                total_steps=len(lesson.steps),
                message_type="announcement"
            )
        
        # Rate limit analysis
        last_time = self.last_analysis_time.get(session_id, 0)
        if now - last_time < self.min_analysis_interval:
            return None
        
        self.last_analysis_time[session_id] = now
        session.frame_count += 1
        
        # STATE: OBSERVING - Analyze if step is complete or needs correction
        try:
            image = vision_processor.decode_base64_frame(frame_base64)
            img_buffer = io.BytesIO()
            image.save(img_buffer, format='JPEG', quality=60)
            img_bytes = img_buffer.getvalue()
            
            # Ask AI to evaluate progress
            prompt = f"""Look at this image. The person is learning: "{lesson.title}"

Current step: {current_step.title}
Step details: {current_step.description}

Evaluate their progress. Respond with ONLY this JSON:
{{"status": "working" or "done" or "wrong", "issue": "brief description if wrong"}}

- "working": They are correctly working on the step
- "done": They have clearly completed this step
- "wrong": They are doing something incorrect"""

            response = await asyncio.to_thread(
                self._call_ollama, img_bytes, prompt
            )
            
            result = self._parse_response(response)
            status = result.get("status", "working")
            
            # Handle different states
            if status == "done":
                # Require minimum time on step before allowing completion
                step_start = self.step_start_time.get(session_id, now)
                time_on_step = now - step_start
                if time_on_step < self.min_step_duration:
                    print(f"[AITeacher] Step done detected but only {time_on_step:.1f}s elapsed (min {self.min_step_duration}s). Ignoring.")
                    status = "working"  # Don't complete yet
                else:
                    return await self._handle_step_complete(session_id, session, lesson, current_step, now)
            
            elif status == "wrong" and not self.correction_given.get(session_id, False):
                return self._handle_correction(session_id, session, lesson, current_step, result, now)
            
            else:
                # Still working - show encouraging status (no audio to avoid spam)
                return FeedbackEvent(
                    text_overlays=[
                        TextOverlay(
                            text=f"Step {session.current_step + 1}/{len(lesson.steps)}: {current_step.title}",
                            x=0.5, y=0.15, font_size=18, color="#00FF00",
                            background_color="rgba(0,0,0,0.85)"
                        ),
                        TextOverlay(
                            text="Keep going...",
                            x=0.5, y=0.88, font_size=16, color="#888888",
                            background_color="rgba(0,0,0,0.6)"
                        )
                    ],
                    annotations=[],
                    audio_text=None,  # No audio while observing
                    current_step=session.current_step,
                    total_steps=len(lesson.steps),
                    message_type="observing"
                )
                
        except Exception as e:
            print(f"[AITeacher] Error: {e}")
            return None
    
    async def _handle_step_complete(
        self, session_id: str, session: SessionState, 
        lesson: Lesson, current_step, now: float
    ) -> FeedbackEvent:
        """Handle step completion - praise and advance"""
        
        # Move to next step
        session.current_step += 1
        self.step_announced[session_id] = False
        self.correction_given[session_id] = False
        self.teaching_state[session_id] = TeachingState.ANNOUNCING
        self.step_start_time[session_id] = now  # Reset timer for new step
        
        if session.current_step >= len(lesson.steps):
            return self._create_completion_feedback(lesson)
        
        next_step = lesson.steps[session.current_step]
        
        # Praise and announce next
        praise = "Great job! "
        next_instruction = f"Now, step {session.current_step + 1}: {next_step.title}"
        
        self.last_speech_time[session_id] = now
        self.step_announced[session_id] = True
        self.teaching_state[session_id] = TeachingState.OBSERVING
        
        return FeedbackEvent(
            text_overlays=[
                TextOverlay(
                    text="✓ Step Complete!",
                    x=0.5, y=0.45, font_size=24, color="#00FF00",
                    background_color="rgba(0,0,0,0.9)"
                ),
                TextOverlay(
                    text=f"Step {session.current_step + 1}/{len(lesson.steps)}: {next_step.title}",
                    x=0.5, y=0.55, font_size=18, color="#FFFFFF",
                    background_color="rgba(0,0,0,0.85)"
                )
            ],
            annotations=[],
            audio_text=praise + next_instruction,
            current_step=session.current_step,
            total_steps=len(lesson.steps),
            message_type="step_complete"
        )
    
    def _handle_correction(
        self, session_id: str, session: SessionState,
        lesson: Lesson, current_step, result: dict, now: float
    ) -> FeedbackEvent:
        """Handle correction when user does something wrong"""
        
        self.correction_given[session_id] = True
        
        issue = result.get("issue", "")
        correction = f"Hold on. {issue}" if issue else f"Let me help. {current_step.description}"
        
        # Only speak if cooldown passed
        can_speak = (now - self.last_speech_time.get(session_id, 0)) >= self.min_speech_interval
        if can_speak:
            self.last_speech_time[session_id] = now
        
        return FeedbackEvent(
            text_overlays=[
                TextOverlay(
                    text=f"Step {session.current_step + 1}: {current_step.title}",
                    x=0.5, y=0.15, font_size=18, color="#FFAA00",
                    background_color="rgba(0,0,0,0.85)"
                ),
                TextOverlay(
                    text=correction[:80],
                    x=0.5, y=0.88, font_size=16, color="#FFAA00",
                    background_color="rgba(0,0,0,0.85)"
                )
            ],
            annotations=[],
            audio_text=correction if can_speak else None,
            current_step=session.current_step,
            total_steps=len(lesson.steps),
            message_type="correction"
        )
    
    def _create_completion_feedback(self, lesson: Lesson) -> FeedbackEvent:
        """Create feedback for lesson completion"""
        return FeedbackEvent(
            text_overlays=[
                TextOverlay(
                    text="🎉 Lesson Complete!",
                    x=0.5, y=0.45, font_size=28, color="#00FF00",
                    background_color="rgba(0,0,0,0.9)"
                ),
                TextOverlay(
                    text=f"You've mastered: {lesson.title}",
                    x=0.5, y=0.55, font_size=18, color="#FFFFFF",
                    background_color="rgba(0,0,0,0.85)"
                )
            ],
            annotations=[],
            audio_text=f"Congratulations! You've completed {lesson.title}!",
            current_step=len(lesson.steps) - 1,
            total_steps=len(lesson.steps),
            message_type="complete"
        )
    
    def _call_ollama(self, image_bytes: bytes, prompt: str) -> str:
        response = ollama.chat(
            model=self.model_name,
            messages=[{
                'role': 'user',
                'content': prompt,
                'images': [image_bytes]
            }]
        )
        return response['message']['content']
    
    def _parse_response(self, response: str) -> dict:
        try:
            clean = response.strip()
            start = clean.find("{")
            end = clean.rfind("}") + 1
            if start >= 0 and end > start:
                return json.loads(clean[start:end])
        except:
            pass
        return {"status": "working"}


# Global instance
ai_teacher = AITeacher()
