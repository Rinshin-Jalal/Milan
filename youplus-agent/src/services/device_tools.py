"""
Device Tools

Provides tools for agent to interact with user's device
(battery level, vibration, flash screen, etc.)
"""

import logging
from typing import Optional
from livekit import rtc

logger = logging.getLogger(__name__)


class DeviceTools:
    """Device interaction tools for accountability calls"""

    def __init__(self, room: rtc.Room):
        self.room = room

    async def get_battery_level(self) -> Optional[int]:
        """
        Request battery level from iOS device
        Returns battery percentage (0-100) or None if unavailable
        """
        try:
            # Send data message to request battery level
            await self._send_device_command("get_battery_level")

            # In real implementation, would wait for response from iOS app
            # For now, return None (not implemented)
            logger.info("Battery level requested from device")
            return None

        except Exception as e:
            logger.error(f"Error requesting battery level: {e}")
            return None

    async def vibrate_device(self, pattern: str = "default"):
        """
        Trigger vibration on iOS device

        Patterns:
        - default: Single vibration
        - double: Two quick vibrations
        - alert: Strong alert vibration
        """
        try:
            await self._send_device_command("vibrate", {"pattern": pattern})
            logger.info(f"Vibration triggered: {pattern}")

        except Exception as e:
            logger.error(f"Error triggering vibration: {e}")

    async def flash_screen(self, duration_ms: int = 500):
        """
        Flash the screen white (attention grabber)

        Args:
            duration_ms: Duration of flash in milliseconds
        """
        try:
            await self._send_device_command("flash_screen", {"duration": duration_ms})
            logger.info(f"Screen flash triggered: {duration_ms}ms")

        except Exception as e:
            logger.error(f"Error flashing screen: {e}")

    async def play_sound(self, sound_type: str = "alert"):
        """
        Play a sound on the device

        Sound types:
        - alert: Attention alert sound
        - success: Success chime
        - warning: Warning beep
        """
        try:
            await self._send_device_command("play_sound", {"type": sound_type})
            logger.info(f"Sound played: {sound_type}")

        except Exception as e:
            logger.error(f"Error playing sound: {e}")

    async def update_ui_state(self, state: str, data: dict = None):
        """
        Update UI state on iOS app

        States:
        - show_promise_input: Show promise input form
        - highlight_commitment: Highlight commitment text
        - show_encouragement: Show encouraging message
        """
        try:
            payload = {"state": state}
            if data:
                payload["data"] = data

            await self._send_device_command("update_ui", payload)
            logger.info(f"UI state updated: {state}")

        except Exception as e:
            logger.error(f"Error updating UI state: {e}")

    async def _send_device_command(self, command: str, payload: dict = None):
        """
        Send command to iOS device via data channel

        Commands are sent as JSON messages through LiveKit data channel
        """
        import json

        message = {
            "type": "device_command",
            "command": command,
            "payload": payload or {}
        }

        # Send to all participants (in practice, just the user)
        data = json.dumps(message).encode("utf-8")

        for participant in self.room.remote_participants.values():
            await self.room.local_participant.publish_data(
                data,
                destination_sids=[participant.sid]
            )

    # Tool function definitions for LLM function calling
    @staticmethod
    def get_tool_definitions() -> list:
        """
        Get tool definitions for LLM function calling

        These can be registered with the LLM to allow it to call device functions
        """
        return [
            {
                "type": "function",
                "function": {
                    "name": "vibrate_device",
                    "description": "Make the user's phone vibrate to get their attention",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "pattern": {
                                "type": "string",
                                "enum": ["default", "double", "alert"],
                                "description": "Vibration pattern"
                            }
                        }
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "flash_screen",
                    "description": "Flash the screen white to grab attention (use sparingly)",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "duration_ms": {
                                "type": "integer",
                                "description": "Duration in milliseconds (default 500)"
                            }
                        }
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "play_sound",
                    "description": "Play a sound effect on the user's device",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "sound_type": {
                                "type": "string",
                                "enum": ["alert", "success", "warning"],
                                "description": "Type of sound to play"
                            }
                        }
                    }
                }
            }
        ]
