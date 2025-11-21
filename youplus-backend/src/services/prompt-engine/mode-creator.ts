/**
 * Mode Creator
 *
 * Creates complete call configurations with mood-specific prompts
 */

import { TemplateEngine } from './template-engine';
import { callModeRegistry } from './call-mode-registry';
import type { Identity, IdentityStatus, MoodType } from '../../types/database';

export interface CallMode {
  mood: MoodType;
  systemPrompt: string;
  firstMessage: string;
  conversationStyle: string;
}

export class ModeCreator {
  private templateEngine: TemplateEngine;

  constructor(maxTokens: number = 2000) {
    this.templateEngine = new TemplateEngine(maxTokens);
  }

  /**
   * Create complete call mode configuration
   */
  createCallMode(
    identity: Identity,
    status: IdentityStatus,
    mood?: MoodType,
    supermemoryContext?: string
  ): CallMode {
    // Determine mood if not provided
    const determinedMood = mood || this.determineMoodFromMetrics(status);

    // Get mood configuration
    const modeDefinition = callModeRegistry.getMode(determinedMood);

    // Generate base system prompt
    let systemPrompt = this.templateEngine.generateSystemPrompt(
      identity,
      status,
      determinedMood,
      supermemoryContext
    );

    // Add mood-specific additions
    if (modeDefinition) {
      systemPrompt += '\n\n' + modeDefinition.config.systemPromptAdditions;
    }

    // Generate first message
    const firstMessage = this.templateEngine.generateFirstMessage(identity, determinedMood);

    return {
      mood: determinedMood,
      systemPrompt,
      firstMessage,
      conversationStyle: modeDefinition?.config.approach || 'Balanced accountability'
    };
  }

  /**
   * Determine mood from user metrics
   */
  private determineMoodFromMetrics(status: IdentityStatus): MoodType {
    const successRate = status.success_rate || 0;
    const streakDays = status.current_streak_days || 0;

    return callModeRegistry.determineMood(successRate, streakDays);
  }

  /**
   * Create emergency call mode (user triggered)
   */
  createEmergencyMode(
    identity: Identity,
    status: IdentityStatus,
    supermemoryContext?: string
  ): CallMode {
    const baseMode = this.createCallMode(identity, status, 'supportive', supermemoryContext);

    // Override with emergency-specific messaging
    baseMode.systemPrompt += `

## EMERGENCY CALL MODE

The user initiated this call themselves - they need help NOW. This is critical.

**Emergency Approach:**
- Jump straight into helping them
- Ask "What's going on?" or "What do you need right now?"
- Skip the normal check-in routine
- Focus entirely on their immediate crisis
- Help them create an immediate action plan (next 1 hour)
- Be a stabilizing presence
- Don't end the call until they feel better

This is not a regular check-in. They reached out because they're struggling in this moment.
`;

    baseMode.firstMessage = `Hey ${identity.identity_name}, I got your emergency call. What's going on right now?`;

    return baseMode;
  }

  /**
   * Create celebration call mode (milestone achieved)
   */
  createMilestoneMode(
    identity: Identity,
    status: IdentityStatus,
    milestone: string,
    supermemoryContext?: string
  ): CallMode {
    const baseMode = this.createCallMode(identity, status, 'celebration', supermemoryContext);

    baseMode.systemPrompt += `

## MILESTONE CELEBRATION

**Milestone Achieved:** ${milestone}

**Celebration Approach:**
- Start with authentic excitement
- Have them describe what this milestone means to them
- Ask what made this possible (so they can replicate it)
- Reflect on how far they've come
- Set the next milestone together
- Capture this moment - they should feel proud

Make this feel special. Milestones matter.
`;

    baseMode.firstMessage = `${identity.identity_name}! You hit ${milestone}! How does it feel?`;

    return baseMode;
  }

  /**
   * Create check-in mode (user hasn't had call in a while)
   */
  createReconnectionMode(
    identity: Identity,
    status: IdentityStatus,
    daysSinceLastCall: number,
    supermemoryContext?: string
  ): CallMode {
    const baseMode = this.createCallMode(identity, status, 'supportive', supermemoryContext);

    baseMode.systemPrompt += `

## RECONNECTION CALL

It's been ${daysSinceLastCall} days since their last call. They may have:
- Fallen off track
- Been avoiding calls
- Lost motivation
- Had life get in the way

**Reconnection Approach:**
- Non-judgmental tone - just glad to reconnect
- Acknowledge the gap without making them feel guilty
- Focus on "fresh start" energy
- Ask what's been happening (genuinely curious, not accusatory)
- Keep it light and positive
- Get them to commit to ONE small thing today
- Rebuild the habit, don't overwhelm

The goal is to get them back in the rhythm, not to scold them.
`;

    baseMode.firstMessage = `Hey ${identity.identity_name}, it's been a minute! Good to reconnect. What's been going on?`;

    return baseMode;
  }

  /**
   * Get mode statistics for analytics
   */
  getModeAnalytics(mood: MoodType) {
    const modeDefinition = callModeRegistry.getMode(mood);
    return {
      mood,
      approach: modeDefinition?.config.approach,
      tone: modeDefinition?.config.tone
    };
  }
}

/**
 * Export singleton instance
 */
export const modeCreator = new ModeCreator(2000);
