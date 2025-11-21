/**
 * LiveKit Service
 *
 * Handles LiveKit room management and webhook processing
 */

import type { Call, CallInsights } from '../../types/database';
import { SupabaseService } from '../../db/supabase';
import { SupermemoryService } from './supermemory';

export interface LiveKitWebhookEvent {
  event: string;
  room?: {
    name: string;
    sid: string;
  };
  participant?: {
    identity: string;
    sid: string;
  };
  createdAt: number;
  [key: string]: any;
}

export class LiveKitService {
  constructor(
    private supabase: SupabaseService,
    private supermemory: SupermemoryService
  ) {}

  /**
   * Handle LiveKit webhook events
   */
  async handleWebhook(event: LiveKitWebhookEvent): Promise<void> {
    console.log('LiveKit webhook event:', event.event);

    switch (event.event) {
      case 'room_started':
        await this.handleRoomStarted(event);
        break;

      case 'room_finished':
        await this.handleRoomFinished(event);
        break;

      case 'participant_joined':
        await this.handleParticipantJoined(event);
        break;

      case 'participant_left':
        await this.handleParticipantLeft(event);
        break;

      default:
        console.log('Unhandled event type:', event.event);
    }
  }

  /**
   * Handle room started event
   */
  private async handleRoomStarted(event: LiveKitWebhookEvent): Promise<void> {
    if (!event.room) return;

    console.log(`Room started: ${event.room.name}`);
    // Optional: Update call record to mark as started
  }

  /**
   * Handle room finished event
   */
  private async handleRoomFinished(event: LiveKitWebhookEvent): Promise<void> {
    if (!event.room) return;

    console.log(`Room finished: ${event.room.name}`);

    try {
      // Extract call data from room name
      const roomName = event.room.name;
      const parts = roomName.split('-');
      const userId = parts[1]; // youplus-{userId}-{timestamp}

      // Find the call record
      const calls = await this.supabase.getCallHistory(userId, 5);
      const call = calls.find(c => c.livekit_room_name === roomName);

      if (!call) {
        console.error(`Call not found for room: ${roomName}`);
        return;
      }

      // Get transcript and metadata from room metadata
      const transcript = event.transcript || {};
      const duration = event.duration || 0;

      // Process transcript and extract insights
      const insights = await this.extractInsights(transcript);

      // Update call record
      await this.supabase.updateCall(call.id, {
        transcript_json: transcript,
        duration_seconds: duration,
        call_successful: duration > 30, // At least 30 seconds
        call_answered: true,
        insights,
        ended_at: new Date().toISOString()
      });

      // Update streak
      await this.supabase.updateStreakAfterCall(userId, duration > 30);

      // Store insights to Supermemory
      const identity = await this.supabase.getIdentity(userId);
      if (identity?.supermemory_user_id) {
        await this.supermemory.storeCallInsights(
          identity.supermemory_user_id,
          call.id,
          {
            promises: insights.promises_made,
            goals: insights.goals_mentioned,
            blockers: insights.blockers,
            sentiment: insights.sentiment,
            transcript: JSON.stringify(transcript)
          }
        );
      }

      // Create promises in database
      for (const promise of insights.promises_made) {
        await this.supabase.createPromise({
          user_id: userId,
          call_id: call.id,
          promise_text: promise,
          status: 'pending',
          promise_date: new Date().toISOString().split('T')[0]
        });
      }

      console.log(`Call ${call.id} processed successfully`);
    } catch (error) {
      console.error('Error processing room finished event:', error);
    }
  }

  /**
   * Handle participant joined event
   */
  private async handleParticipantJoined(event: LiveKitWebhookEvent): Promise<void> {
    if (!event.participant || !event.room) return;

    console.log(`Participant ${event.participant.identity} joined room ${event.room.name}`);

    // Update call attempt status
    const userId = event.participant.identity.replace('user-', '');
    const calls = await this.supabase.getCallHistory(userId, 1);

    if (calls.length > 0) {
      const call = calls[0];
      await this.supabase.createCallAttempt({
        user_id: userId,
        call_id: call.id,
        attempt_number: 1,
        attempt_status: 'answered'
      });
    }
  }

  /**
   * Handle participant left event
   */
  private async handleParticipantLeft(event: LiveKitWebhookEvent): Promise<void> {
    if (!event.participant) return;

    console.log(`Participant ${event.participant.identity} left room`);
  }

  /**
   * Extract insights from transcript using AI
   */
  private async extractInsights(transcript: any): Promise<CallInsights> {
    // This would typically use OpenAI to analyze the transcript
    // For now, return default insights structure

    // In production, you would:
    // 1. Format the transcript
    // 2. Send to OpenAI GPT-4o-mini with analysis prompt
    // 3. Parse the structured response

    const insights: CallInsights = {
      promises_made: [],
      goals_mentioned: [],
      blockers: [],
      sentiment: 'neutral',
      excuses_used: [],
      commitment_level: 5,
      action_items: []
    };

    // TODO: Implement actual AI analysis
    // const analysis = await this.analyzeTranscriptWithAI(transcript);
    // return this.parseAnalysisResponse(analysis);

    return insights;
  }

  /**
   * Analyze transcript with OpenAI (placeholder)
   */
  private async analyzeTranscriptWithAI(transcript: any): Promise<string> {
    // This would call OpenAI API
    // const response = await openai.chat.completions.create({
    //   model: "gpt-4o-mini",
    //   messages: [
    //     {
    //       role: "system",
    //       content: "Analyze this accountability call transcript and extract..."
    //     },
    //     {
    //       role: "user",
    //       content: JSON.stringify(transcript)
    //     }
    //   ]
    // });
    // return response.choices[0].message.content;

    return '';
  }
}
