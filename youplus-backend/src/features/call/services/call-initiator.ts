/**
 * Call Initiator Service
 *
 * Handles the initiation of accountability calls:
 * - Creates LiveKit room
 * - Sends VoIP push notification
 * - Creates call record in database
 */

import { SupabaseService } from '../../../db/supabase';
import type { CallConfig } from '../../../types/database';

export interface LiveKitConfig {
  apiKey: string;
  apiSecret: string;
  wsUrl: string;
}

export interface APNsConfig {
  keyId: string;
  teamId: string;
  privateKey: string;
  bundleId: string;
}

export class CallInitiatorService {
  constructor(
    private supabase: SupabaseService,
    private livekitConfig: LiveKitConfig,
    private apnsConfig: APNsConfig
  ) {}

  /**
   * Initiate a call
   */
  async initiateCall(callConfig: CallConfig): Promise<{ callId: string; success: boolean }> {
    try {
      // Create LiveKit room and token
      const livekitToken = await this.createLiveKitRoom(callConfig);
      callConfig.livekitToken = livekitToken;

      // Create call record in database
      const call = await this.supabase.createCall({
        user_id: callConfig.userId,
        call_type: callConfig.callType,
        call_mood: callConfig.mood,
        call_uuid: callConfig.callUUID,
        livekit_room_name: callConfig.livekitRoomName,
        call_successful: false,
        call_answered: false,
        insights: {
          promises_made: [],
          goals_mentioned: [],
          blockers: [],
          sentiment: 'neutral',
          excuses_used: [],
          commitment_level: 0,
          action_items: []
        }
      });

      // Create call attempt record
      await this.supabase.createCallAttempt({
        user_id: callConfig.userId,
        call_id: call.id,
        attempt_number: 1,
        attempt_status: 'initiated'
      });

      // Send VoIP push notification
      await this.sendVoIPPush(callConfig);

      return {
        callId: call.id,
        success: true
      };
    } catch (error) {
      console.error('Error initiating call:', error);
      return {
        callId: '',
        success: false
      };
    }
  }

  /**
   * Create LiveKit room and generate JWT token
   */
  private async createLiveKitRoom(callConfig: CallConfig): Promise<string> {
    // Import LiveKit SDK (will be available via dependencies)
    const { AccessToken } = await import('livekit-server-sdk');

    const at = new AccessToken(
      this.livekitConfig.apiKey,
      this.livekitConfig.apiSecret,
      {
        identity: `user-${callConfig.userId}`,
        name: callConfig.userId,
        metadata: JSON.stringify({
          callUUID: callConfig.callUUID,
          systemPrompt: callConfig.systemPrompt,
          firstMessage: callConfig.firstMessage,
          voiceId: callConfig.voiceId,
          mood: callConfig.mood,
          supermemoryUserId: callConfig.supermemoryUserId
        })
      }
    );

    at.addGrant({
      roomJoin: true,
      room: callConfig.livekitRoomName,
      canPublish: true,
      canSubscribe: true
    });

    return await at.toJwt();
  }

  /**
   * Send VoIP push notification to iOS app
   */
  private async sendVoIPPush(callConfig: CallConfig): Promise<void> {
    // Get user's VoIP push token
    const user = await this.supabase.getUser(callConfig.userId);

    if (!user.voip_push_token) {
      throw new Error('User does not have VoIP push token');
    }

    // Prepare APNs payload
    const payload = {
      aps: {
        alert: {
          title: 'Accountability Call',
          body: 'Your daily check-in is ready'
        },
        sound: 'default',
        'content-available': 1
      },
      callUUID: callConfig.callUUID,
      livekitRoomName: callConfig.livekitRoomName,
      livekitToken: callConfig.livekitToken,
      callType: callConfig.callType,
      mood: callConfig.mood
    };

    // Send push notification (implementation depends on APNs library)
    await this.sendAPNsPush(user.voip_push_token, payload);
  }

  /**
   * Send APNs push notification
   */
  private async sendAPNsPush(deviceToken: string, payload: any): Promise<void> {
    // This is a simplified implementation
    // In production, use a proper APNs library like 'apn' or 'node-apn'

    const apnsUrl = 'https://api.push.apple.com/3/device/';
    const url = `${apnsUrl}${deviceToken}`;

    const headers = {
      'authorization': `bearer ${await this.generateAPNsJWT()}`,
      'apns-topic': `${this.apnsConfig.bundleId}.voip`,
      'apns-push-type': 'voip',
      'apns-priority': '10'
    };

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`APNs push failed: ${response.statusText}`);
    }
  }

  /**
   * Generate APNs JWT token
   */
  private async generateAPNsJWT(): Promise<string> {
    // This would use a JWT library to sign the token with the APNs private key
    // For now, return a placeholder
    // In production: use jose, jsonwebtoken, or similar library

    // const jwt = await new SignJWT({
    //   iss: this.apnsConfig.teamId,
    //   iat: Math.floor(Date.now() / 1000)
    // })
    // .setProtectedHeader({ alg: 'ES256', kid: this.apnsConfig.keyId })
    // .sign(privateKey);

    return 'apns-jwt-token-placeholder';
  }
}
