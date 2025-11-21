/**
 * Prompt Engine - Main Export
 *
 * Provides the complete prompt generation system with:
 * - Template engine with 40% token optimization
 * - Mood-based personality system
 * - Dynamic intelligence loading
 * - Call mode variations
 */

export { TemplateEngine } from './template-engine';
export { CallModeRegistry, callModeRegistry } from './call-mode-registry';
export { ModeCreator, modeCreator } from './mode-creator';
export type { IntelligenceSection, PromptTemplate } from './template-engine';
export type { CallModeDefinition } from './call-mode-registry';
export type { CallMode } from './mode-creator';

import { modeCreator } from './mode-creator';
import type { Identity, IdentityStatus, MoodType } from '../../types/database';

/**
 * Main prompt engine interface
 */
export class PromptEngine {
  /**
   * Generate complete call configuration
   */
  static generateCallConfig(
    identity: Identity,
    status: IdentityStatus,
    callType: 'daily' | 'emergency' | 'celebration' | 'check_in',
    supermemoryContext?: string,
    milestone?: string
  ) {
    switch (callType) {
      case 'emergency':
        return modeCreator.createEmergencyMode(identity, status, supermemoryContext);

      case 'celebration':
        return modeCreator.createMilestoneMode(
          identity,
          status,
          milestone || 'your milestone',
          supermemoryContext
        );

      case 'check_in':
        const daysSinceLastCall = status.last_call_at
          ? Math.floor((Date.now() - new Date(status.last_call_at).getTime()) / (1000 * 60 * 60 * 24))
          : 7;
        return modeCreator.createReconnectionMode(identity, status, daysSinceLastCall, supermemoryContext);

      case 'daily':
      default:
        return modeCreator.createCallMode(identity, status, undefined, supermemoryContext);
    }
  }

  /**
   * Determine optimal mood for user
   */
  static determineMood(status: IdentityStatus): MoodType {
    const successRate = status.success_rate || 0;
    const streakDays = status.current_streak_days || 0;

    if (successRate > 80 || streakDays >= 7) {
      return 'celebration';
    } else if (successRate < 40 || streakDays === 0) {
      return 'supportive';
    }
    return 'accountability';
  }
}
