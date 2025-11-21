"""
You+ LiveKit Agent - Main Entry Point

Handles real-time accountability conversations with:
- STT: Cartesia Ink for speech-to-text
- LLM: OpenAI GPT-4o-mini for conversation
- TTS: Cartesia Sonic-3 with cloned voice
- VAD: Silero VAD for voice activity detection
"""

import os
import asyncio
import json
import logging
from typing import Optional, Dict, Any
from dotenv import load_dotenv

from livekit import rtc
from livekit.agents import (
    AutoSubscribe,
    JobContext,
    WorkerOptions,
    cli,
    llm,
)
from livekit.agents.voice_assistant import VoiceAssistant
from livekit.plugins import openai, silero

from services.supermemory import SupermemoryService
from services.conversation_manager import ConversationManager
from services.device_tools import DeviceTools
from services.post_call_processor import PostCallProcessor

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class YouPlusAgent:
    """Main agent class for You+ accountability calls"""

    def __init__(self):
        self.supermemory = SupermemoryService(
            api_key=os.getenv("SUPERMEMORY_API_KEY"),
            api_url=os.getenv("SUPERMEMORY_API_URL", "https://api.supermemory.ai")
        )
        self.post_processor = PostCallProcessor(
            supabase_url=os.getenv("SUPABASE_URL"),
            supabase_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY"),
            openai_api_key=os.getenv("OPENAI_API_KEY")
        )

    async def entrypoint(self, ctx: JobContext):
        """Main entry point for agent"""
        logger.info(f"Starting agent for room: {ctx.room.name}")

        # Extract metadata from room
        metadata = self.extract_room_metadata(ctx)
        if not metadata:
            logger.error("Failed to extract room metadata")
            return

        # Load Supermemory context
        supermemory_context = await self.load_supermemory_context(metadata)

        # Initialize conversation manager
        conversation_manager = ConversationManager(
            user_id=metadata["user_id"],
            call_uuid=metadata["call_uuid"],
            mood=metadata["mood"]
        )

        # Enhance system prompt with Supermemory context
        enhanced_prompt = self.enhance_system_prompt(
            metadata["system_prompt"],
            supermemory_context
        )

        # Initialize AI models
        initial_ctx = llm.ChatContext().append(
            role="system",
            text=enhanced_prompt
        )

        # Connect to room
        await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

        # Initialize device tools
        device_tools = DeviceTools(ctx.room)

        # Create assistant with STT -> LLM -> TTS pipeline
        assistant = VoiceAssistant(
            vad=silero.VAD.load(),  # Voice Activity Detection
            stt=openai.STT(
                model="whisper-1"  # Using OpenAI Whisper for STT
            ),
            llm=openai.LLM(
                model="gpt-4o-mini",
                temperature=0.7
            ),
            tts=self.create_tts_model(metadata["voice_id"]),
            chat_ctx=initial_ctx,
        )

        # Register device tool functions
        @assistant.on("function_calls_finished")
        def on_function_calls_finished(called_functions: list):
            conversation_manager.track_function_calls(called_functions)

        # Start assistant
        assistant.start(ctx.room)

        # Speak first message
        await assistant.say(metadata["first_message"], allow_interruptions=True)

        # Track conversation
        @assistant.on("user_speech_committed")
        def on_user_speech(msg: llm.ChatMessage):
            conversation_manager.add_user_message(msg.content)

        @assistant.on("agent_speech_committed")
        def on_agent_speech(msg: llm.ChatMessage):
            conversation_manager.add_agent_message(msg.content)

        # Wait for conversation to end
        logger.info("Agent started, waiting for conversation...")

        # Keep agent alive until participant leaves
        async for event in rtc.RoomEvent(ctx.room):
            if event.type == rtc.RoomEventType.PARTICIPANT_DISCONNECTED:
                logger.info("Participant disconnected")
                break

        # Process conversation after call ends
        await self.process_post_call(
            metadata,
            conversation_manager.get_transcript(),
            supermemory_context
        )

        logger.info("Agent finished")

    def extract_room_metadata(self, ctx: JobContext) -> Optional[Dict[str, Any]]:
        """Extract metadata from room"""
        try:
            # Metadata is stored in room or participant metadata
            for participant in ctx.room.remote_participants.values():
                if participant.metadata:
                    metadata = json.loads(participant.metadata)
                    return {
                        "user_id": metadata.get("userId"),
                        "call_uuid": metadata.get("callUUID"),
                        "system_prompt": metadata.get("systemPrompt"),
                        "first_message": metadata.get("firstMessage"),
                        "voice_id": metadata.get("voiceId"),
                        "mood": metadata.get("mood"),
                        "supermemory_user_id": metadata.get("supermemoryUserId")
                    }

            # Fallback: try to parse from room name
            # Room name format: youplus-{userId}-{timestamp}
            parts = ctx.room.name.split("-")
            if len(parts) >= 2:
                return {
                    "user_id": parts[1],
                    "call_uuid": ctx.room.name,
                    "system_prompt": "You are an accountability coach.",
                    "first_message": "Hey, let's check in on your commitment.",
                    "voice_id": "default",
                    "mood": "accountability",
                    "supermemory_user_id": None
                }

            return None
        except Exception as e:
            logger.error(f"Error extracting metadata: {e}")
            return None

    async def load_supermemory_context(self, metadata: Dict[str, Any]) -> str:
        """Load context from Supermemory"""
        if not metadata.get("supermemory_user_id"):
            return ""

        try:
            context = await self.supermemory.get_recent_context(
                metadata["supermemory_user_id"]
            )
            return self.supermemory.format_context_for_prompt(context)
        except Exception as e:
            logger.error(f"Error loading Supermemory context: {e}")
            return ""

    def enhance_system_prompt(self, base_prompt: str, supermemory_context: str) -> str:
        """Enhance system prompt with Supermemory context"""
        if not supermemory_context:
            return base_prompt

        enhanced = base_prompt + "\n\n## Live Memory Context\n\n"
        enhanced += supermemory_context
        enhanced += "\n\nReference these recent memories naturally in your conversation."

        return enhanced

    def create_tts_model(self, voice_id: str):
        """Create TTS model with Cartesia (or fallback to OpenAI)"""
        # Note: Cartesia integration would require custom plugin
        # For now, use OpenAI TTS as fallback
        return openai.TTS(
            model="tts-1",
            voice="nova"  # Options: alloy, echo, fable, onyx, nova, shimmer
        )

    async def process_post_call(
        self,
        metadata: Dict[str, Any],
        transcript: list,
        supermemory_context: str
    ):
        """Process call after it ends"""
        try:
            logger.info("Processing post-call analytics...")

            await self.post_processor.process_call(
                user_id=metadata["user_id"],
                call_uuid=metadata["call_uuid"],
                transcript=transcript,
                supermemory_user_id=metadata.get("supermemory_user_id")
            )

            logger.info("Post-call processing complete")
        except Exception as e:
            logger.error(f"Error in post-call processing: {e}")


# Main entry point
if __name__ == "__main__":
    agent = YouPlusAgent()
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=agent.entrypoint,
            prewarm_fnc=None  # Optional: function to prewarm models
        )
    )
