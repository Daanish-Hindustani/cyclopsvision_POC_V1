"""
Vision Processor Service
Handles video frame extraction and encoding for AI analysis
"""
import cv2
import base64
import io
from PIL import Image
from typing import List, Optional
import os
import tempfile


class VisionProcessor:
    """Processes video files and frames for AI analysis"""
    
    def __init__(self, keyframe_interval: int = 30):
        """
        Initialize the vision processor
        
        Args:
            keyframe_interval: Extract one frame every N frames
        """
        self.keyframe_interval = keyframe_interval
    
    def extract_keyframes(self, video_path: str, output_dir: str, max_frames: int = 10) -> List[str]:
        """
        Extract keyframes from a video file
        
        Args:
            video_path: Path to the video file
            output_dir: Directory to save extracted frames
            max_frames: Maximum number of frames to extract
            
        Returns:
            List of paths to extracted keyframes
        """
        os.makedirs(output_dir, exist_ok=True)
        
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Could not open video: {video_path}")
        
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        fps = cap.get(cv2.CAP_PROP_FPS)
        
        # Calculate interval to get max_frames evenly distributed
        interval = max(1, total_frames // max_frames)
        
        keyframe_paths = []
        frame_idx = 0
        saved_count = 0
        
        while cap.isOpened() and saved_count < max_frames:
            ret, frame = cap.read()
            if not ret:
                break
            
            if frame_idx % interval == 0:
                # Resize for API efficiency
                frame = self._resize_frame(frame, max_width=800)
                
                # Save frame
                frame_path = os.path.join(output_dir, f"keyframe_{saved_count:03d}.jpg")
                cv2.imwrite(frame_path, frame, [cv2.IMWRITE_JPEG_QUALITY, 85])
                keyframe_paths.append(frame_path)
                saved_count += 1
            
            frame_idx += 1
        
        cap.release()
        return keyframe_paths
    
    def decode_base64_frame(self, base64_data: str) -> Image.Image:
        """
        Decode a base64 encoded image
        
        Args:
            base64_data: Base64 encoded image string
            
        Returns:
            PIL Image object
        """
        # Remove data URL prefix if present
        if "," in base64_data:
            base64_data = base64_data.split(",")[1]
        
        image_data = base64.b64decode(base64_data)
        image = Image.open(io.BytesIO(image_data))
        return image
    
    def encode_frame_base64(self, image: Image.Image, quality: int = 70) -> str:
        """
        Encode a PIL Image to base64
        
        Args:
            image: PIL Image object
            quality: JPEG quality (0-100)
            
        Returns:
            Base64 encoded string
        """
        # Resize if too large
        if image.width > 800:
            ratio = 800 / image.width
            new_size = (800, int(image.height * ratio))
            image = image.resize(new_size, Image.Resampling.LANCZOS)
        
        buffer = io.BytesIO()
        image.save(buffer, format="JPEG", quality=quality)
        return base64.b64encode(buffer.getvalue()).decode("utf-8")
    
    def load_keyframes_as_base64(self, keyframe_paths: List[str]) -> List[str]:
        """
        Load keyframes and encode as base64
        
        Args:
            keyframe_paths: List of paths to keyframe images
            
        Returns:
            List of base64 encoded images
        """
        encoded_frames = []
        for path in keyframe_paths:
            if os.path.exists(path):
                image = Image.open(path)
                encoded_frames.append(self.encode_frame_base64(image))
        return encoded_frames
    
    def _resize_frame(self, frame, max_width: int = 800):
        """Resize frame maintaining aspect ratio"""
        height, width = frame.shape[:2]
        if width > max_width:
            ratio = max_width / width
            new_size = (max_width, int(height * ratio))
            frame = cv2.resize(frame, new_size, interpolation=cv2.INTER_AREA)
        return frame


# Global instance
vision_processor = VisionProcessor()
