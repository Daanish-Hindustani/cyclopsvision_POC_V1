"""
Step Generator Service
Automatically generates lesson steps from description or video using AI
"""
import ollama
import json
from typing import List
from models.schemas import LessonStep


class StepGenerator:
    """
    Generates structured lesson steps from a task description
    """
    
    def __init__(self):
        self.model_name = 'llava:7b'
        print("[StepGenerator] Initialized with llava:7b")
    
    def generate_steps_from_description(self, title: str, description: str) -> List[LessonStep]:
        """
        Generate lesson steps from a text description
        """
        prompt = f"""You are a teaching assistant. Break down this task into clear, actionable steps.

TASK: {title}
DESCRIPTION: {description}

Create 3-6 simple, actionable steps for completing this task. Each step should be:
- One clear action
- Observable (can be visually verified)
- Short (max 15 words)

Respond with ONLY this JSON array (no other text):
[
  {{"step_number": 1, "title": "Step title", "description": "Brief description"}},
  {{"step_number": 2, "title": "Step title", "description": "Brief description"}}
]"""

        try:
            response = ollama.chat(
                model=self.model_name,
                messages=[{'role': 'user', 'content': prompt}]
            )
            
            result = response['message']['content']
            steps = self._parse_steps(result)
            
            if steps:
                print(f"[StepGenerator] Generated {len(steps)} steps")
                return steps
                
        except Exception as e:
            print(f"[StepGenerator] Error generating steps: {e}")
        
        # Fallback: create basic steps from description
        return self._create_fallback_steps(title, description)
    
    def _parse_steps(self, response: str) -> List[LessonStep]:
        """Parse AI response into LessonStep objects"""
        try:
            # Extract JSON array from response
            clean = response.strip()
            
            # Handle markdown code blocks
            if "```" in clean:
                parts = clean.split("```")
                for part in parts:
                    if "[" in part:
                        clean = part.strip()
                        if clean.startswith("json"):
                            clean = clean[4:].strip()
                        break
            
            # Find array bounds
            start = clean.find("[")
            end = clean.rfind("]") + 1
            if start >= 0 and end > start:
                clean = clean[start:end]
            
            data = json.loads(clean)
            
            steps = []
            for i, item in enumerate(data):
                step = LessonStep(
                    step_number=item.get("step_number", i),
                    title=item.get("title", f"Step {i+1}"),
                    description=item.get("description", "")
                )
                steps.append(step)
            
            return steps
            
        except Exception as e:
            print(f"[StepGenerator] Parse error: {e}")
            return []
    
    def _create_fallback_steps(self, title: str, description: str) -> List[LessonStep]:
        """Create basic steps if AI generation fails"""
        # Split description into sentences for basic steps
        sentences = [s.strip() for s in description.replace('\n', '. ').split('.') if s.strip()]
        
        steps = []
        for i, sentence in enumerate(sentences[:5]):  # Max 5 steps
            if len(sentence) > 10:  # Skip very short fragments
                steps.append(LessonStep(
                    step_number=i,
                    title=sentence[:50] + ("..." if len(sentence) > 50 else ""),
                    description=sentence
                ))
        
        # Ensure at least one step
        if not steps:
            steps.append(LessonStep(
                step_number=0,
                title=title,
                description=description or "Complete the task"
            ))
        
        return steps


# Global instance
step_generator = StepGenerator()
