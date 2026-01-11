# Cyclops Vision POC

AI-powered visual instruction platform - Proof of Concept

## Overview

Cyclops Vision enables instructors to create AI Teachers from video demonstrations and learners to receive real-time visual + audio guidance while streaming live video.

## Architecture

- **Backend**: Python FastAPI with local Ollama (llava:7b)
- **Client**: Next.js PWA (mobile-optimized)
- **Protocol**: WebSocket for streaming OR REST for event-based guidance

### Simplified API (POC v2)

```bash
# Create a lesson (simplified)
POST /api/lessons/lesson
{"title": "Basic Pipe Repair", "steps": ["Pick up wrench", "Attach to pipe", "Tighten clockwise"]}

# Request AI guidance (event-based)
POST /ai/guide
{"lesson_step": 1, "step_description": "Pick up wrench", "image": "<base64>", "confidence": 0.7}
# Returns: {"audio_instruction": "...", "overlay_image": null}
```

## Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- Gemini API key (set in `backend/.env`)

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run server
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### Client Setup

```bash
cd client

# Install dependencies
npm install

# Create .env.local with:
# NEXT_PUBLIC_API_URL=http://localhost:8000
# NEXT_PUBLIC_WS_URL=ws://localhost:8000

# Run dev server
npm run dev
```

### Testing on iPhone

1. Find your machine's local IP: `ifconfig | grep inet`
2. Update `client/.env.local` with your IP:
   ```
   NEXT_PUBLIC_API_URL=http://YOUR_IP:8000
   NEXT_PUBLIC_WS_URL=ws://YOUR_IP:8000
   ```
3. Ensure iPhone is on the same WiFi network
4. Navigate to `http://YOUR_IP:3000` on iPhone Safari

## Usage

1. **Create a Lesson** (Instructor)
   - Go to `/instructor`
   - Upload a demonstration video (optional)
   - Add title, description, and steps
   - Click "Create AI Teacher"

2. **Learn with AI** (Learner)
   - Go to `/learner`
   - Select an AI Teacher
   - Allow camera access
   - Click "Start Session"
   - Follow the on-screen instructions and audio guidance

## Tech Stack

- **Backend**: FastAPI, Gemini Vision API, WebSockets
- **Client**: Next.js 14, TypeScript, Web Speech API
- **AI**: Google Gemini 1.5 Flash for vision analysis

## Project Structure

```
cyclopsvision_POC/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── models/schemas.py    # Pydantic models
│   ├── routers/
│   │   ├── lessons.py       # Lesson CRUD
│   │   └── stream.py        # WebSocket streaming
│   └── services/
│       ├── ai_teacher.py    # Gemini Vision logic
│       ├── vision_processor.py
│       └── tts_service.py
├── client/
│   ├── app/
│   │   ├── page.tsx         # Landing
│   │   ├── instructor/      # Lesson creation
│   │   └── learner/         # Learning interface
│   └── components/
│       ├── CameraCapture.tsx
│       ├── OverlayRenderer.tsx
│       └── AudioPlayer.tsx
└── README.md
```
