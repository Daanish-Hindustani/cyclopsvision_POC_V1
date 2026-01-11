"""
Text-to-Speech Service
Uses browser-based Web Speech API (client-side) - this service just prepares the text
"""
from typing import Optional


class TTSService:
    """
    TTS Service for Cyclops Vision
    
    Note: Actual speech synthesis happens client-side using Web Speech API.
    This service prepares and validates text for speech.
    """
    
    def __init__(self, max_text_length: int = 500):
        self.max_text_length = max_text_length
    
    def prepare_speech_text(self, text: str) -> str:
        """
        Prepare text for speech synthesis
        
        Args:
            text: Raw instruction text
            
        Returns:
            Cleaned and optimized text for speech
        """
        # Truncate if too long
        if len(text) > self.max_text_length:
            text = text[:self.max_text_length] + "..."
        
        # Clean up for better speech
        text = text.replace("\n", " ")
        text = text.replace("  ", " ")
        text = text.strip()
        
        return text
    
    def split_into_chunks(self, text: str, max_chunk_size: int = 150) -> list[str]:
        """
        Split long text into speakable chunks
        
        Args:
            text: Text to split
            max_chunk_size: Maximum characters per chunk
            
        Returns:
            List of text chunks
        """
        if len(text) <= max_chunk_size:
            return [text]
        
        # Split on sentence boundaries
        sentences = text.replace(". ", ".|").replace("! ", "!|").replace("? ", "?|").split("|")
        
        chunks = []
        current_chunk = ""
        
        for sentence in sentences:
            if len(current_chunk) + len(sentence) <= max_chunk_size:
                current_chunk += sentence + " "
            else:
                if current_chunk:
                    chunks.append(current_chunk.strip())
                current_chunk = sentence + " "
        
        if current_chunk:
            chunks.append(current_chunk.strip())
        
        return chunks


# Global instance
tts_service = TTSService()
