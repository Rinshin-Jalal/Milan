"""
Post-Call Processor

Analyzes call transcripts and stores insights
"""

import logging
import json
from typing import List, Dict, Any, Optional
import aiohttp
from openai import AsyncOpenAI
from supabase import create_client, AsyncClient

logger = logging.getLogger(__name__)


class PostCallProcessor:
    """Processes call data after conversation ends"""

    def __init__(
        self,
        supabase_url: str,
        supabase_key: str,
        openai_api_key: str
    ):
        self.supabase: AsyncClient = create_client(supabase_url, supabase_key)
        self.openai = AsyncOpenAI(api_key=openai_api_key)

    async def process_call(
        self,
        user_id: str,
        call_uuid: str,
        transcript: List[Dict[str, Any]],
        supermemory_user_id: Optional[str] = None
    ):
        """
        Process call after it ends:
        1. Analyze transcript with GPT-4o-mini
        2. Extract insights
        3. Store to Supermemory
        4. Update database
        """
        logger.info(f"Processing call {call_uuid} for user {user_id}")

        try:
            # Find call record
            call_record = await self._find_call_record(call_uuid)
            if not call_record:
                logger.error(f"Call record not found: {call_uuid}")
                return

            # Analyze transcript
            insights = await self.analyze_transcript(transcript)

            # Update call record with insights
            await self._update_call_record(call_record["id"], insights, transcript)

            # Create promise records
            await self._create_promises(user_id, call_record["id"], insights)

            # Update pattern profile
            await self._update_pattern_profile(user_id, insights)

            # Store to Supermemory
            if supermemory_user_id:
                await self._store_to_supermemory(
                    supermemory_user_id,
                    call_record["id"],
                    insights
                )

            logger.info(f"Call processing complete for {call_uuid}")

        except Exception as e:
            logger.error(f"Error processing call: {e}")
            raise

    async def analyze_transcript(
        self,
        transcript: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Analyze transcript using GPT-4o-mini to extract structured insights
        """
        # Format transcript for analysis
        formatted_transcript = self._format_transcript(transcript)

        # Analysis prompt
        analysis_prompt = """
Analyze this accountability call transcript and extract the following information in JSON format:

{
  "promises_made": ["list of specific commitments or promises"],
  "goals_mentioned": ["list of goals discussed"],
  "blockers": ["list of obstacles or challenges mentioned"],
  "sentiment": "positive|negative|neutral",
  "excuses_used": ["list of excuses given"],
  "commitment_level": 1-10,
  "action_items": ["list of specific action items"],
  "key_insights": ["list of important insights or patterns"],
  "engagement_level": "high|medium|low"
}

Transcript:
""" + formatted_transcript

        try:
            response = await self.openai.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {
                        "role": "system",
                        "content": "You are an expert at analyzing accountability conversations. Extract structured insights from call transcripts."
                    },
                    {
                        "role": "user",
                        "content": analysis_prompt
                    }
                ],
                temperature=0.3,
                response_format={"type": "json_object"}
            )

            insights = json.loads(response.choices[0].message.content)
            logger.info("Transcript analysis complete")
            return insights

        except Exception as e:
            logger.error(f"Error analyzing transcript: {e}")
            # Return default insights on error
            return {
                "promises_made": [],
                "goals_mentioned": [],
                "blockers": [],
                "sentiment": "neutral",
                "excuses_used": [],
                "commitment_level": 5,
                "action_items": [],
                "key_insights": [],
                "engagement_level": "medium"
            }

    def _format_transcript(self, transcript: List[Dict[str, Any]]) -> str:
        """Format transcript for analysis"""
        formatted = []
        for msg in transcript:
            role = "User" if msg["role"] == "user" else "Coach"
            formatted.append(f"{role}: {msg['content']}")
        return "\n".join(formatted)

    async def _find_call_record(self, call_uuid: str) -> Optional[Dict[str, Any]]:
        """Find call record by UUID"""
        try:
            response = await self.supabase.table("calls") \
                .select("*") \
                .eq("call_uuid", call_uuid) \
                .execute()

            if response.data and len(response.data) > 0:
                return response.data[0]
            return None

        except Exception as e:
            logger.error(f"Error finding call record: {e}")
            return None

    async def _update_call_record(
        self,
        call_id: str,
        insights: Dict[str, Any],
        transcript: List[Dict[str, Any]]
    ):
        """Update call record with insights and transcript"""
        try:
            await self.supabase.table("calls").update({
                "transcript_json": transcript,
                "insights": insights,
                "call_successful": True,
                "ended_at": "now()"
            }).eq("id", call_id).execute()

            logger.info(f"Call record updated: {call_id}")

        except Exception as e:
            logger.error(f"Error updating call record: {e}")
            raise

    async def _create_promises(
        self,
        user_id: str,
        call_id: str,
        insights: Dict[str, Any]
    ):
        """Create promise records from insights"""
        promises = insights.get("promises_made", [])

        for promise_text in promises:
            try:
                await self.supabase.table("promises").insert({
                    "user_id": user_id,
                    "call_id": call_id,
                    "promise_text": promise_text,
                    "status": "pending",
                    "promise_date": "now()"
                }).execute()

                logger.info(f"Promise created: {promise_text[:50]}...")

            except Exception as e:
                logger.error(f"Error creating promise: {e}")

    async def _update_pattern_profile(
        self,
        user_id: str,
        insights: Dict[str, Any]
    ):
        """Update user's pattern profile with new insights"""
        try:
            # Get current pattern profile
            response = await self.supabase.table("identity_status") \
                .select("pattern_profile") \
                .eq("user_id", user_id) \
                .execute()

            if not response.data or len(response.data) == 0:
                logger.warning(f"Pattern profile not found for user {user_id}")
                return

            current_profile = response.data[0].get("pattern_profile", {})

            # Update excuse frequency
            excuse_freq = current_profile.get("excuse_frequency", {})
            for excuse in insights.get("excuses_used", []):
                excuse_freq[excuse] = excuse_freq.get(excuse, 0) + 1

            # Add emerging patterns
            emerging = current_profile.get("emerging_patterns", [])
            for insight in insights.get("key_insights", [])[:3]:  # Top 3
                if insight not in emerging:
                    emerging.append(insight)
                    if len(emerging) > 10:  # Keep max 10
                        emerging.pop(0)

            # Update profile
            updated_profile = {
                **current_profile,
                "excuse_frequency": excuse_freq,
                "emerging_patterns": emerging,
                "last_sentiment": insights.get("sentiment"),
                "last_commitment_level": insights.get("commitment_level"),
                "last_engagement": insights.get("engagement_level")
            }

            await self.supabase.table("identity_status").update({
                "pattern_profile": updated_profile
            }).eq("user_id", user_id).execute()

            logger.info(f"Pattern profile updated for user {user_id}")

        except Exception as e:
            logger.error(f"Error updating pattern profile: {e}")

    async def _store_to_supermemory(
        self,
        supermemory_user_id: str,
        call_id: str,
        insights: Dict[str, Any]
    ):
        """Store insights to Supermemory (placeholder)"""
        # This would use the SupermemoryService
        # For now, just log
        logger.info(f"Would store to Supermemory: {supermemory_user_id}, {call_id}")
