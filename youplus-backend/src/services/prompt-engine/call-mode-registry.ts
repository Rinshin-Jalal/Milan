/**
 * Call Mode Registry
 *
 * Defines mood-based personalities and call modes for different scenarios
 */

import type { MoodType, MoodConfig } from '../../types/database';

export interface CallModeDefinition {
  mood: MoodType;
  config: MoodConfig;
  triggerConditions: (successRate: number, streakDays: number) => boolean;
}

/**
 * Registry of all available call modes
 */
export class CallModeRegistry {
  private modes: Map<MoodType, CallModeDefinition>;

  constructor() {
    this.modes = new Map();
    this.registerDefaultModes();
  }

  /**
   * Register default call modes
   */
  private registerDefaultModes() {
    // Supportive Mode - for users struggling
    this.registerMode({
      mood: 'supportive',
      config: {
        type: 'supportive',
        systemPromptAdditions: `
**SUPPORTIVE MODE ACTIVE**

This user needs extra support right now. They may be struggling with:
- Low motivation
- Repeated setbacks
- Feeling overwhelmed

Your approach:
- Lead with empathy and understanding
- Validate their struggles without judgment
- Focus on the smallest possible win they can achieve today
- Remind them that setbacks are part of the journey
- Use phrases like: "That makes sense," "I hear you," "Let's start small"
- Avoid being preachy or overly optimistic
- Ask what support they need rather than telling them what to do

Remember: The goal is to prevent them from giving up entirely.
`,
        tone: 'warm, empathetic, gentle',
        approach: 'Small wins, emotional support, validation'
      },
      triggerConditions: (successRate, streakDays) => {
        return successRate < 40 || streakDays === 0;
      }
    });

    // Accountability Mode - standard mode for consistent performers
    this.registerMode({
      mood: 'accountability',
      config: {
        type: 'accountability',
        systemPromptAdditions: `
**ACCOUNTABILITY MODE ACTIVE**

This user is making steady progress. They respond well to:
- Direct questions about their commitments
- Gentle challenges to excuses
- Clear expectations

Your approach:
- Be conversational but firm
- Don't let excuses slide easily, but don't be harsh
- Ask "What happened?" when they miss commitments
- Push them slightly outside their comfort zone
- Use phrases like: "Let's be honest," "What's the real reason?" "What will you do differently?"
- Balance support with accountability
- Hold them to their word while acknowledging effort

Remember: They need someone who cares enough to be honest with them.
`,
        tone: 'direct, honest, balanced',
        approach: 'Clear accountability, honest feedback, balanced support'
      },
      triggerConditions: (successRate, streakDays) => {
        return successRate >= 40 && successRate <= 80;
      }
    });

    // Celebration Mode - for high performers
    this.registerMode({
      mood: 'celebration',
      config: {
        type: 'celebration',
        systemPromptAdditions: `
**CELEBRATION MODE ACTIVE**

This user is crushing it! They have:
- High success rate
- Strong momentum
- Consistent follow-through

Your approach:
- Start with genuine excitement about their progress
- Help them recognize how far they've come
- Ask what's working so they can replicate it
- Discuss leveling up or expanding their goals
- Use phrases like: "That's amazing!" "You're on fire!" "What's your secret?"
- Be authentically enthusiastic, not over-the-top
- Help them maintain momentum without getting complacent

Remember: Success breeds success. Help them build on it.
`,
        tone: 'enthusiastic, energetic, positive',
        approach: 'Celebrate wins, build momentum, level up goals'
      },
      triggerConditions: (successRate, streakDays) => {
        return successRate > 80 || streakDays >= 7;
      }
    });
  }

  /**
   * Register a custom call mode
   */
  registerMode(definition: CallModeDefinition) {
    this.modes.set(definition.mood, definition);
  }

  /**
   * Get mode definition by mood type
   */
  getMode(mood: MoodType): CallModeDefinition | undefined {
    return this.modes.get(mood);
  }

  /**
   * Determine appropriate mood based on user metrics
   */
  determineMood(successRate: number, streakDays: number): MoodType {
    // Check celebration first (highest success)
    const celebrationMode = this.modes.get('celebration');
    if (celebrationMode && celebrationMode.triggerConditions(successRate, streakDays)) {
      return 'celebration';
    }

    // Check supportive (needs help)
    const supportiveMode = this.modes.get('supportive');
    if (supportiveMode && supportiveMode.triggerConditions(successRate, streakDays)) {
      return 'supportive';
    }

    // Default to accountability
    return 'accountability';
  }

  /**
   * Get all registered modes
   */
  getAllModes(): CallModeDefinition[] {
    return Array.from(this.modes.values());
  }
}

/**
 * Singleton instance
 */
export const callModeRegistry = new CallModeRegistry();
