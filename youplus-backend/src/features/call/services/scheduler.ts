/**
 * Call Scheduler Service
 *
 * Handles scheduled daily calls via cron triggers
 */

import { SupabaseService } from '../../../db/supabase';
import { SupermemoryService } from '../../../services/external/supermemory';
import { CallConfigService } from './call-config';
import { CallInitiatorService } from './call-initiator';

export interface SchedulerStats {
  totalEligible: number;
  callsInitiated: number;
  callsFailed: number;
  errors: string[];
}

export class CallSchedulerService {
  constructor(
    private supabase: SupabaseService,
    private callConfigService: CallConfigService,
    private callInitiatorService: CallInitiatorService
  ) {}

  /**
   * Process all eligible users for scheduled calls
   */
  async processScheduledCalls(): Promise<SchedulerStats> {
    const stats: SchedulerStats = {
      totalEligible: 0,
      callsInitiated: 0,
      callsFailed: 0,
      errors: []
    };

    try {
      // Get all eligible users
      const eligibleUsers = await this.supabase.getEligibleUsersForCalls();
      stats.totalEligible = eligibleUsers.length;

      console.log(`Found ${eligibleUsers.length} eligible users for scheduled calls`);

      // Process each user
      for (const user of eligibleUsers) {
        try {
          await this.processUserCall(user.id);
          stats.callsInitiated++;
        } catch (error) {
          stats.callsFailed++;
          const errorMessage = error instanceof Error ? error.message : String(error);
          stats.errors.push(`User ${user.id}: ${errorMessage}`);
          console.error(`Failed to initiate call for user ${user.id}:`, error);
        }
      }

      console.log(`Scheduler completed: ${stats.callsInitiated} initiated, ${stats.callsFailed} failed`);
    } catch (error) {
      console.error('Scheduler error:', error);
      stats.errors.push(`Scheduler error: ${error instanceof Error ? error.message : String(error)}`);
    }

    return stats;
  }

  /**
   * Process call for a single user
   */
  private async processUserCall(userId: string): Promise<void> {
    // Validate eligibility
    const eligibility = await this.callConfigService.validateCallEligibility(userId);
    if (!eligibility.eligible) {
      throw new Error(eligibility.reason || 'User not eligible');
    }

    // Check if user already had a call today
    const hasCallToday = await this.hasCallToday(userId);
    if (hasCallToday) {
      console.log(`User ${userId} already had a call today, skipping`);
      return;
    }

    // Generate call configuration
    const callConfig = await this.callConfigService.generateCallConfig({
      userId,
      callType: 'daily'
    });

    // Initiate the call
    const result = await this.callInitiatorService.initiateCall(callConfig);

    if (!result.success) {
      throw new Error('Failed to initiate call');
    }

    console.log(`Call initiated for user ${userId}, callId: ${result.callId}`);
  }

  /**
   * Check if user already had a call today
   */
  private async hasCallToday(userId: string): Promise<boolean> {
    const callHistory = await this.supabase.getCallHistory(userId, 1);

    if (callHistory.length === 0) {
      return false;
    }

    const lastCall = callHistory[0];
    const lastCallDate = new Date(lastCall.created_at);
    const today = new Date();

    return (
      lastCallDate.getFullYear() === today.getFullYear() &&
      lastCallDate.getMonth() === today.getMonth() &&
      lastCallDate.getDate() === today.getDate()
    );
  }

  /**
   * Manually trigger call for specific user
   */
  async triggerManualCall(
    userId: string,
    callType: 'daily' | 'emergency' | 'celebration' | 'check_in' = 'daily',
    milestone?: string
  ): Promise<{ callId: string; success: boolean }> {
    try {
      // Generate call configuration
      const callConfig = await this.callConfigService.generateCallConfig({
        userId,
        callType,
        milestone
      });

      // Initiate the call
      const result = await this.callInitiatorService.initiateCall(callConfig);

      return result;
    } catch (error) {
      console.error(`Failed to trigger manual call for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Retry failed call (with backoff)
   */
  async retryFailedCall(callId: string, attemptNumber: number): Promise<void> {
    if (attemptNumber > 3) {
      console.log(`Max retry attempts reached for call ${callId}`);
      return;
    }

    // Wait before retrying (exponential backoff)
    const delayMs = Math.pow(2, attemptNumber) * 1000; // 2s, 4s, 8s
    await new Promise(resolve => setTimeout(resolve, delayMs));

    // TODO: Re-initiate call with same configuration
    console.log(`Retrying call ${callId}, attempt ${attemptNumber}`);
  }
}
