"""
Supermemory Service for Python Agent

Handles memory storage and retrieval
"""

import aiohttp
import logging
from typing import Dict, List, Any, Optional

logger = logging.getLogger(__name__)


class SupermemoryService:
    """Service for interacting with Supermemory API"""

    def __init__(self, api_key: str, api_url: str):
        self.api_key = api_key
        self.api_url = api_url
        self.headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }

    async def get_recent_context(
        self,
        user_id: str,
        limit: int = 10
    ) -> Dict[str, List[str]]:
        """Retrieve recent context for user"""
        try:
            async with aiohttp.ClientSession() as session:
                payload = {
                    "userId": user_id,
                    "limit": limit,
                    "types": ["promise", "goal", "blocker", "insight", "progress"]
                }

                async with session.post(
                    f"{self.api_url}/v1/memories/search",
                    headers=self.headers,
                    json=payload
                ) as response:
                    if response.status != 200:
                        logger.error(f"Supermemory API error: {response.status}")
                        return self._empty_context()

                    data = await response.json()
                    memories = data.get("memories", [])

                    return {
                        "promises": [m["content"] for m in memories if m.get("type") == "promise"],
                        "goals": [m["content"] for m in memories if m.get("type") == "goal"],
                        "progress": [m["content"] for m in memories if m.get("type") == "progress"],
                        "blockers": [m["content"] for m in memories if m.get("type") == "blocker"],
                        "insights": [m["content"] for m in memories if m.get("type") == "insight"]
                    }

        except Exception as e:
            logger.error(f"Error fetching Supermemory context: {e}")
            return self._empty_context()

    async def store_call_insights(
        self,
        user_id: str,
        call_id: str,
        insights: Dict[str, Any]
    ) -> bool:
        """Store call insights to Supermemory"""
        try:
            async with aiohttp.ClientSession() as session:
                # Store promises
                for promise in insights.get("promises", []):
                    await self._add_memory(
                        session,
                        user_id,
                        promise,
                        "promise",
                        {"call_id": call_id}
                    )

                # Store goals
                for goal in insights.get("goals", []):
                    await self._add_memory(
                        session,
                        user_id,
                        goal,
                        "goal",
                        {"call_id": call_id}
                    )

                # Store blockers
                for blocker in insights.get("blockers", []):
                    await self._add_memory(
                        session,
                        user_id,
                        blocker,
                        "blocker",
                        {"call_id": call_id}
                    )

                logger.info(f"Stored insights to Supermemory for call {call_id}")
                return True

        except Exception as e:
            logger.error(f"Error storing insights to Supermemory: {e}")
            return False

    async def _add_memory(
        self,
        session: aiohttp.ClientSession,
        user_id: str,
        content: str,
        memory_type: str,
        metadata: Dict[str, Any]
    ):
        """Add a single memory"""
        payload = {
            "userId": user_id,
            "content": content,
            "type": memory_type,
            "metadata": metadata
        }

        async with session.post(
            f"{self.api_url}/v1/memories",
            headers=self.headers,
            json=payload
        ) as response:
            if response.status not in [200, 201]:
                logger.error(f"Failed to add memory: {response.status}")

    def format_context_for_prompt(self, context: Dict[str, List[str]]) -> str:
        """Format context for prompt injection"""
        formatted = []

        if context.get("promises"):
            formatted.append("**Recent Promises:**")
            for i, p in enumerate(context["promises"], 1):
                formatted.append(f"{i}. {p}")
            formatted.append("")

        if context.get("goals"):
            formatted.append("**Active Goals:**")
            for i, g in enumerate(context["goals"], 1):
                formatted.append(f"{i}. {g}")
            formatted.append("")

        if context.get("blockers"):
            formatted.append("**Known Blockers:**")
            for i, b in enumerate(context["blockers"], 1):
                formatted.append(f"{i}. {b}")
            formatted.append("")

        if context.get("progress"):
            formatted.append("**Recent Progress:**")
            for i, p in enumerate(context["progress"], 1):
                formatted.append(f"{i}. {p}")

        return "\n".join(formatted) if formatted else "No recent context available."

    def _empty_context(self) -> Dict[str, List[str]]:
        """Return empty context structure"""
        return {
            "promises": [],
            "goals": [],
            "progress": [],
            "blockers": [],
            "insights": []
        }
