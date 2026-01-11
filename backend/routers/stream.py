"""
Stream Router
WebSocket endpoint for real-time video streaming and AI feedback
"""
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import json
import uuid
from typing import Dict

from models.schemas import StreamMessage, FeedbackEvent, TextOverlay
from services.ai_teacher import ai_teacher

router = APIRouter(tags=["stream"])

# Active connections
active_connections: Dict[str, WebSocket] = {}


@router.websocket("/ws/stream/{session_id}")
async def stream_endpoint(websocket: WebSocket, session_id: str):
    """
    WebSocket endpoint for video streaming
    
    Client sends:
    - {"type": "start", "lesson_id": "..."} - Start session
    - {"type": "frame", "frame_data": "base64..."} - Video frame
    - {"type": "stop"} - End session
    
    Server sends:
    - FeedbackEvent JSON with text_overlays, annotations, audio_text
    """
    await websocket.accept()
    active_connections[session_id] = websocket
    
    print(f"Client connected: {session_id}")
    
    try:
        while True:
            # Receive message
            data = await websocket.receive_text()
            
            try:
                message = json.loads(data)
                msg_type = message.get("type", "")
                
                if msg_type == "start":
                    # Start learning session
                    lesson_id = message.get("lesson_id")
                    if not lesson_id:
                        await send_error(websocket, "lesson_id required")
                        continue
                    
                    try:
                        session = ai_teacher.start_session(session_id, lesson_id)
                        lesson = ai_teacher.get_lesson(lesson_id)
                        
                        # Send welcome message
                        welcome = FeedbackEvent(
                            text_overlays=[
                                TextOverlay(
                                    text=f"Starting: {lesson.title}",
                                    x=0.5,
                                    y=0.1,
                                    font_size=24,
                                    color="#00FF00"
                                ),
                                TextOverlay(
                                    text="Position yourself and the task in view",
                                    x=0.5,
                                    y=0.85,
                                    font_size=18
                                )
                            ],
                            audio_text=f"Welcome! Let's learn {lesson.title}. Position yourself and the task in view.",
                            current_step=0,
                            total_steps=len(lesson.steps),
                            message_type="info"
                        )
                        await websocket.send_text(welcome.model_dump_json())
                        
                    except ValueError as e:
                        await send_error(websocket, str(e))
                
                elif msg_type == "frame":
                    # Process video frame
                    frame_data = message.get("frame_data")
                    if not frame_data:
                        continue
                    
                    # Analyze frame
                    feedback = await ai_teacher.analyze_frame(session_id, frame_data)
                    
                    if feedback:
                        await websocket.send_text(feedback.model_dump_json())
                
                elif msg_type == "stop":
                    # End session
                    ai_teacher.end_session(session_id)
                    
                    goodbye = FeedbackEvent(
                        text_overlays=[
                            TextOverlay(
                                text="Session ended. Great work!",
                                x=0.5,
                                y=0.5,
                                font_size=28,
                                color="#00FF00"
                            )
                        ],
                        audio_text="Session ended. Great work!",
                        message_type="info"
                    )
                    await websocket.send_text(goodbye.model_dump_json())
                    break
                
            except json.JSONDecodeError:
                await send_error(websocket, "Invalid JSON")
                
    except WebSocketDisconnect:
        print(f"Client disconnected: {session_id}")
    finally:
        # Cleanup
        ai_teacher.end_session(session_id)
        if session_id in active_connections:
            del active_connections[session_id]


async def send_error(websocket: WebSocket, message: str):
    """Send error message to client"""
    error = FeedbackEvent(
        text_overlays=[TextOverlay(text=message, color="#FF0000")],
        message_type="error"
    )
    await websocket.send_text(error.model_dump_json())
