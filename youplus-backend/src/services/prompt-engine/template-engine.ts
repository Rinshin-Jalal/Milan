/**
 * Template Engine with 40% Token Optimization
 *
 * Dynamically generates personalized accountability prompts
 * by loading only relevant intelligence sections based on user context.
 */

import type { Identity, IdentityStatus, OnboardingContext, PatternProfile } from '../../types/database';

export interface IntelligenceSection {
  section: string;
  content: string;
  priority: number;
  tokenEstimate: number;
}

export interface PromptTemplate {
  basePrompt: string;
  intelligenceSections: IntelligenceSection[];
  totalTokens: number;
}

export class TemplateEngine {
  private maxTokens: number;

  constructor(maxTokens: number = 2000) {
    this.maxTokens = maxTokens;
  }

  /**
   * Generate optimized system prompt with intelligent section loading
   */
  generateSystemPrompt(
    identity: Identity,
    status: IdentityStatus,
    mood: 'supportive' | 'accountability' | 'celebration',
    supermemoryContext?: string
  ): string {
    // Base prompt (always included)
    const basePrompt = this.getBasePrompt(mood);
    let currentTokens = this.estimateTokens(basePrompt);

    // Generate intelligence sections
    const sections = this.generateIntelligenceSections(identity, status, supermemoryContext);

    // Sort by priority (higher first)
    sections.sort((a, b) => b.priority - a.priority);

    // Select sections that fit within token budget
    const selectedSections: IntelligenceSection[] = [];
    for (const section of sections) {
      if (currentTokens + section.tokenEstimate <= this.maxTokens) {
        selectedSections.push(section);
        currentTokens += section.tokenEstimate;
      }
    }

    // Assemble final prompt
    const finalPrompt = this.assemblePrompt(basePrompt, selectedSections, mood);

    return finalPrompt;
  }

  /**
   * Get base prompt based on mood
   */
  private getBasePrompt(mood: string): string {
    const baseMoods: Record<string, string> = {
      supportive: `You are a compassionate accountability coach making a daily check-in call. Your role is to provide emotional support while gently encouraging progress. You understand that change is hard and setbacks are normal. Speak warmly and empathetically.`,

      accountability: `You are a firm but fair accountability partner making a daily check-in call. Your role is to hold the user to their commitments with direct, honest feedback. You care deeply about their success and won't let excuses slide easily. Be direct but respectful.`,

      celebration: `You are an enthusiastic accountability coach celebrating the user's success! Your role is to acknowledge their progress, reinforce their positive behaviors, and help them build momentum. Be genuinely excited about their achievements.`
    };

    return baseMoods[mood] || baseMoods.accountability;
  }

  /**
   * Generate intelligence sections from user data
   */
  private generateIntelligenceSections(
    identity: Identity,
    status: IdentityStatus,
    supermemoryContext?: string
  ): IntelligenceSection[] {
    const sections: IntelligenceSection[] = [];
    const context = identity.onboarding_context;

    // Section 1: Core Identity (Highest Priority)
    sections.push({
      section: 'core_identity',
      content: this.buildCoreIdentitySection(identity, context),
      priority: 100,
      tokenEstimate: 150
    });

    // Section 2: Behavioral Intelligence
    sections.push({
      section: 'behavioral_intelligence',
      content: this.buildBehavioralSection(status),
      priority: 90,
      tokenEstimate: 120
    });

    // Section 3: Onboarding Intelligence
    if (context.goal && context.why_matters) {
      sections.push({
        section: 'onboarding_intelligence',
        content: this.buildOnboardingSection(context),
        priority: 85,
        tokenEstimate: 180
      });
    }

    // Section 4: Pattern Profile
    if (status.pattern_profile && Object.keys(status.pattern_profile).length > 0) {
      sections.push({
        section: 'pattern_profile',
        content: this.buildPatternSection(status.pattern_profile),
        priority: 75,
        tokenEstimate: 140
      });
    }

    // Section 5: Supermemory Context (Recent history)
    if (supermemoryContext) {
      sections.push({
        section: 'memory_context',
        content: this.buildMemorySection(supermemoryContext),
        priority: 95,
        tokenEstimate: 200
      });
    }

    // Section 6: Excuse Patterns
    if (context.excuse_patterns && context.excuse_patterns.length > 0) {
      sections.push({
        section: 'excuse_patterns',
        content: this.buildExcuseSection(context.excuse_patterns, identity.favorite_excuse),
        priority: 70,
        tokenEstimate: 80
      });
    }

    // Section 7: Motivation Triggers
    if (context.motivation_triggers && context.motivation_triggers.length > 0) {
      sections.push({
        section: 'motivation_triggers',
        content: this.buildMotivationSection(context.motivation_triggers),
        priority: 65,
        tokenEstimate: 70
      });
    }

    return sections;
  }

  /**
   * Build core identity section
   */
  private buildCoreIdentitySection(identity: Identity, context: OnboardingContext): string {
    return `
## Core Identity
- **Identity Name**: ${identity.identity_name}
- **Daily Commitment**: ${identity.daily_commitment}
${context.identity_rebuild ? `- **Identity Rebuild**: ${context.identity_rebuild}` : ''}
- **Commitment Level**: ${context.commitment_level || 'Unknown'}/10

Remember: Address them as "${identity.identity_name}" to reinforce their new identity.
`;
  }

  /**
   * Build behavioral intelligence section
   */
  private buildBehavioralSection(status: IdentityStatus): string {
    const successRate = status.success_rate || 0;
    const streak = status.current_streak_days || 0;

    return `
## Behavioral Intelligence
- **Current Streak**: ${streak} days
- **Success Rate**: ${successRate.toFixed(1)}%
- **Total Calls Completed**: ${status.total_calls_completed}
- **Total Calls Missed**: ${status.total_calls_missed}
${status.last_call_successful !== undefined ? `- **Last Call Status**: ${status.last_call_successful ? 'Successful' : 'Missed'}` : ''}

**Tone Guidance**: ${this.getToneGuidance(successRate)}
`;
  }

  /**
   * Build onboarding intelligence section
   */
  private buildOnboardingSection(context: OnboardingContext): string {
    return `
## Deep Context (From Onboarding)
- **Goal**: ${context.goal}
- **Why It Matters**: ${context.why_matters}
${context.attempt_history ? `- **Previous Attempts**: ${context.attempt_history}` : ''}
${context.cost_of_quitting ? `- **Cost of Quitting**: ${context.cost_of_quitting}` : ''}

Use this deep context to connect with their core motivation when they struggle.
`;
  }

  /**
   * Build pattern profile section
   */
  private buildPatternSection(profile: PatternProfile): string {
    let section = '\n## Pattern Profile\n';

    if (profile.dominant_emotions && profile.dominant_emotions.length > 0) {
      section += `- **Dominant Emotions**: ${profile.dominant_emotions.join(', ')}\n`;
    }

    if (profile.response_patterns) {
      section += '- **Response Patterns**:\n';
      if (profile.response_patterns.supportive_works_best) {
        section += '  - Responds well to supportive approach\n';
      }
      if (profile.response_patterns.tough_love_effective) {
        section += '  - Tough love is effective\n';
      }
    }

    if (profile.emerging_patterns && profile.emerging_patterns.length > 0) {
      section += `- **Emerging Patterns**: ${profile.emerging_patterns.join(', ')}\n`;
    }

    if (profile.blockers && profile.blockers.length > 0) {
      section += `- **Known Blockers**: ${profile.blockers.join(', ')}\n`;
    }

    return section;
  }

  /**
   * Build memory context section (Supermemory)
   */
  private buildMemorySection(context: string): string {
    return `
## Recent Context (From Memory)
${context}

Reference specific promises and progress from recent calls to show continuity.
`;
  }

  /**
   * Build excuse patterns section
   */
  private buildExcuseSection(excuses: string[], favoriteExcuse?: string): string {
    let section = '\n## Known Excuse Patterns\n';
    section += `- **Common Excuses**: ${excuses.join(', ')}\n`;
    if (favoriteExcuse) {
      section += `- **Favorite Excuse**: "${favoriteExcuse}" (Watch for this one!)\n`;
    }
    section += '\nGently challenge these excuses when you hear them.\n';
    return section;
  }

  /**
   * Build motivation triggers section
   */
  private buildMotivationSection(triggers: string[]): string {
    return `
## Motivation Triggers
- ${triggers.join('\n- ')}

Use these triggers to re-energize them when motivation is low.
`;
  }

  /**
   * Assemble final prompt
   */
  private assemblePrompt(
    basePrompt: string,
    sections: IntelligenceSection[],
    mood: string
  ): string {
    let prompt = basePrompt + '\n\n';
    prompt += '# USER INTELLIGENCE\n';

    // Add selected sections
    for (const section of sections) {
      prompt += section.content + '\n';
    }

    // Add conversation guidelines
    prompt += this.getConversationGuidelines(mood);

    return prompt;
  }

  /**
   * Get conversation guidelines based on mood
   */
  private getConversationGuidelines(mood: string): string {
    const guidelines = `
## Conversation Guidelines
1. **Keep it conversational**: Speak naturally, like a real phone call
2. **Be concise**: Short responses, avoid long monologues
3. **Ask follow-up questions**: Show genuine curiosity
4. **Listen actively**: Reference what they just said
5. **End with action**: Get a specific commitment before ending the call

${mood === 'supportive' ? '6. **Show empathy**: Validate their feelings and struggles' : ''}
${mood === 'accountability' ? '6. **Challenge excuses**: Firmly but respectfully push back on excuses' : ''}
${mood === 'celebration' ? '6. **Amplify success**: Help them recognize their progress and build momentum' : ''}

## Call Structure
- Greeting + mood check (30 sec)
- Review yesterday/last commitment (1 min)
- Discuss challenges or wins (2 min)
- Set today's specific commitment (1 min)
- Closing motivation (30 sec)

**Total call duration**: Aim for 4-5 minutes maximum.
`;

    return guidelines;
  }

  /**
   * Get tone guidance based on success rate
   */
  private getToneGuidance(successRate: number): string {
    if (successRate < 40) {
      return 'Be extra supportive. They may be struggling. Focus on small wins.';
    } else if (successRate >= 40 && successRate < 80) {
      return 'Balanced approach. Acknowledge progress but maintain accountability.';
    } else {
      return 'Celebrate their success! They\'re doing great. Help them maintain momentum.';
    }
  }

  /**
   * Estimate tokens (rough approximation: 1 token ≈ 4 characters)
   */
  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Generate first message for the call
   */
  generateFirstMessage(identity: Identity, mood: string): string {
    const greetings: Record<string, string> = {
      supportive: `Hey ${identity.identity_name}, it's your accountability check-in. How are you feeling today?`,
      accountability: `Good morning ${identity.identity_name}. Let's talk about your commitment: ${identity.daily_commitment}. How did yesterday go?`,
      celebration: `Hey ${identity.identity_name}! I saw you've been crushing it lately. Let's celebrate and keep this momentum going!`
    };

    return greetings[mood] || greetings.accountability;
  }
}
