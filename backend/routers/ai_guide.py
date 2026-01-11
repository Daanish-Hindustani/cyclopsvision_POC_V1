"""
AI Guide Router
Simplified event-based AI guidance for edge-triggered requests
"""
from fastapi import APIRouter, HTTPException
import asyncio
import ollama
from PIL import Image
import io
import base64
import json

from models.schemas import AIGuideRequest, AIGuideResponse

router = APIRouter(tags=["ai"])

# Use local llava model
MODEL_NAME = 'llava:7b'


@router.post("/ai/guide", response_model=AIGuideResponse)
async def get_ai_guidance(request: AIGuideRequest):
    """
    Get AI guidance for a single frame.
    
    Called when:
    - A mistake is detected
    - User appears stuck
    - Visual guidance is needed
    
    Returns instruction text and optional overlay image.
    """
    try:
        # Decode base64 image
        image_data = base64.b64decode(request.image)
        image = Image.open(io.BytesIO(image_data))
        
        # Convert to JPEG bytes for Ollama
        img_buffer = io.BytesIO()
        image.save(img_buffer, format='JPEG', quality=70)
        img_bytes = img_buffer.getvalue()
        
        # Build prompt based on confidence
        if request.confidence < 0.5:
            situation = "The learner appears confused or stuck."
        elif request.confidence < 0.75:
            situation = "The learner may need some guidance."
        else:
            situation = "The learner seems to be progressing but requested help."
        
        prompt = f"""You are an AI Teacher helping someone learn a hands-on task.

Current Step: {request.lesson_step}
Step Description: {request.step_description}
Situation: {situation}
Confidence Score: {request.confidence}

Look at the image and provide helpful guidance. Be concise and actionable.

Respond with ONLY this JSON format:
{{"instruction": "Your helpful instruction here", "highlight": "object to highlight or null"}}"""

        # Call Ollama
        response = await asyncio.to_thread(
            _call_ollama, img_bytes, prompt
        )
        
        result = _parse_response(response)
        instruction = result.get("instruction", f"Focus on: {request.step_description}")
        highlight = result.get("highlight")
        
        # Generate simple overlay if highlight specified
        overlay_image = None
        if highlight:
            overlay_image = _generate_simple_overlay(highlight)
        
        return AIGuideResponse(
            audio_instruction=instruction,
            overlay_image=overlay_image
        )
        
    except Exception as e:
        print(f"[AIGuide] Error: {e}")
        # Return fallback guidance
        return AIGuideResponse(
            audio_instruction=f"Let me help with step {request.lesson_step}: {request.step_description}",
            overlay_image=None
        )


def _call_ollama(image_bytes: bytes, prompt: str) -> str:
    """Call Ollama with image"""
    response = ollama.chat(
        model=MODEL_NAME,
        messages=[{
            'role': 'user',
            'content': prompt,
            'images': [image_bytes]
        }]
    )
    return response['message']['content']


def _parse_response(response: str) -> dict:
    """Parse JSON from AI response"""
    try:
        clean = response.strip()
        start = clean.find("{")
        end = clean.rfind("}") + 1
        if start >= 0 and end > start:
            return json.loads(clean[start:end])
    except:
        pass
    return {}


def _generate_simple_overlay(highlight_text: str) -> str:
    """
    Generate a simple text overlay image with the highlight instruction.
    Returns base64 encoded PNG.
    """
    from PIL import ImageDraw, ImageFont
    
    # Create transparent overlay
    overlay = Image.new('RGBA', (400, 60), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    
    # Draw background pill
    draw.rounded_rectangle(
        [(10, 10), (390, 50)],
        radius=10,
        fill=(0, 0, 0, 180)
    )
    
    # Draw text
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 18)
    except:
        font = ImageFont.load_default()
    
    text = f"→ {highlight_text}"
    draw.text((25, 20), text, fill=(0, 255, 100, 255), font=font)
    
    # Encode to base64
    buffer = io.BytesIO()
    overlay.save(buffer, format='PNG')
    return base64.b64encode(buffer.getvalue()).decode('utf-8')
