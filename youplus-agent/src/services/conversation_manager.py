"""
Conversation Manager

Tracks conversation state and manages dialogue flow
"""

import logging
from typing import List, Dict, Any
from datetime import datetime

logger = logging.getLogger(__name__)


class ConversationManager:
    """Manages conversation state during accountability calls"""

    def __init__(self, user_id: str, call_uuid: str, mood: str):
        self.user_id = user_id
        self.call_uuid = call_uuid
        self.mood = mood
        self.transcript: List[Dict[str, Any]] = []
        self.function_calls: List[Dict[str, Any]] = []
        self.start_time = datetime.now()

    def add_user_message(self, content: str):
        """Add user message to transcript"""
        self.transcript.append({
            "role": "user",
            "content": content,
            "timestamp": datetime.now().isoformat()
        })
        logger.debug(f"User: {content[:50]}...")

    def add_agent_message(self, content: str):
        """Add agent message to transcript"""
        self.transcript.append({
            "role": "agent",
            "content": content,
            "timestamp": datetime.now().isoformat()
        })
        logger.debug(f"Agent: {content[:50]}...")

    def track_function_calls(self, calls: List[Any]):
        """Track function calls made during conversation"""
        for call in calls:
            self.function_calls.append({
                "function": call.function_name if hasattr(call, 'function_name') else str(call),
                "timestamp": datetime.now().isoformat()
            })

    def get_transcript(self) -> List[Dict[str, Any]]:
        """Get full transcript"""
        return self.transcript

    def get_duration(self) -> int:
        """Get call duration in seconds"""
        return int((datetime.now() - self.start_time).total_seconds())

    def get_summary(self) -> Dict[str, Any]:
        """Get conversation summary"""
        return {
            "user_id": self.user_id,
            "call_uuid": self.call_uuid,
            "mood": self.mood,
            "transcript": self.transcript,
            "function_calls": self.function_calls,
            "duration_seconds": self.get_duration(),
            "message_count": len(self.transcript),
            "user_message_count": len([m for m in self.transcript if m["role"] == "user"]),
            "agent_message_count": len([m for m in self.transcript if m["role"] == "agent"])
        }

    def detect_patterns(self) -> Dict[str, Any]:
        """Detect conversation patterns (for analytics)"""
        user_messages = [m["content"] for m in self.transcript if m["role"] == "user"]
        agent_messages = [m["content"] for m in self.transcript if m["role"] == "agent"]

        # Detect excuse words
        excuse_keywords = [
            "busy", "tired", "sick", "forgot", "didn't have time",
            "too late", "too early", "stressed", "emergency"
        ]
        excuses_detected = [
            keyword for keyword in excuse_keywords
            if any(keyword.lower() in msg.lower() for msg in user_messages)
        ]

        # Detect commitment language
        commitment_keywords = [
            "will", "promise", "commit", "going to", "plan to",
            "definitely", "absolutely", "for sure"
        ]
        commitments_detected = [
            keyword for keyword in commitment_keywords
            if any(keyword.lower() in msg.lower() for msg in user_messages)
        ]

        # Detect sentiment (simple keyword-based)
        positive_keywords = ["good", "great", "awesome", "happy", "excited", "motivated"]
        negative_keywords = ["bad", "terrible", "hard", "difficult", "struggling", "failed"]

        positive_count = sum(
            1 for msg in user_messages
            for keyword in positive_keywords
            if keyword in msg.lower()
        )
        negative_count = sum(
            1 for msg in user_messages
            for keyword in negative_keywords
            if keyword in msg.lower()
        )

        sentiment = "neutral"
        if positive_count > negative_count:
            sentiment = "positive"
        elif negative_count > positive_count:
            sentiment = "negative"

        return {
            "excuses_detected": excuses_detected,
            "commitments_detected": commitments_detected,
            "sentiment": sentiment,
            "engagement_level": self._calculate_engagement()
        }

    def _calculate_engagement(self) -> str:
        """Calculate user engagement level"""
        user_messages = [m for m in self.transcript if m["role"] == "user"]

        if not user_messages:
            return "low"

        avg_length = sum(len(m["content"]) for m in user_messages) / len(user_messages)

        if avg_length > 100:
            return "high"
        elif avg_length > 30:
            return "medium"
        else:
            return "low"
