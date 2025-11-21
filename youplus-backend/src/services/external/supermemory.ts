/**
 * Supermemory Service
 *
 * Integrates with Supermemory API for persistent memory storage and retrieval
 */

export interface SupermemoryConfig {
  apiKey: string;
  apiUrl: string;
}

export interface MemoryContext {
  promises: string[];
  goals: string[];
  progress: string[];
  blockers: string[];
  recentInsights: string[];
}

export class SupermemoryService {
  private apiKey: string;
  private apiUrl: string;

  constructor(config: SupermemoryConfig) {
    this.apiKey = config.apiKey;
    this.apiUrl = config.apiUrl;
  }

  /**
   * Store call insights to Supermemory
   */
  async storeCallInsights(
    userId: string,
    callId: string,
    insights: {
      promises: string[];
      goals: string[];
      blockers: string[];
      sentiment: string;
      transcript: string;
    }
  ): Promise<void> {
    try {
      const memories = [
        ...insights.promises.map(p => ({
          type: 'promise',
          content: p,
          metadata: { callId, timestamp: new Date().toISOString() }
        })),
        ...insights.goals.map(g => ({
          type: 'goal',
          content: g,
          metadata: { callId, timestamp: new Date().toISOString() }
        })),
        ...insights.blockers.map(b => ({
          type: 'blocker',
          content: b,
          metadata: { callId, timestamp: new Date().toISOString() }
        }))
      ];

      for (const memory of memories) {
        await this.addMemory(userId, memory.content, memory.type, memory.metadata);
      }
    } catch (error) {
      console.error('Error storing to Supermemory:', error);
      throw error;
    }
  }

  /**
   * Retrieve recent context for user
   */
  async getRecentContext(userId: string, limit: number = 10): Promise<MemoryContext> {
    try {
      const response = await fetch(`${this.apiUrl}/v1/memories/search`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          userId,
          limit,
          types: ['promise', 'goal', 'blocker', 'insight']
        })
      });

      if (!response.ok) {
        throw new Error(`Supermemory API error: ${response.statusText}`);
      }

      const data = await response.json();
      const memories = data.memories || [];

      return {
        promises: memories.filter((m: any) => m.type === 'promise').map((m: any) => m.content),
        goals: memories.filter((m: any) => m.type === 'goal').map((m: any) => m.content),
        progress: memories.filter((m: any) => m.type === 'progress').map((m: any) => m.content),
        blockers: memories.filter((m: any) => m.type === 'blocker').map((m: any) => m.content),
        recentInsights: memories.filter((m: any) => m.type === 'insight').map((m: any) => m.content)
      };
    } catch (error) {
      console.error('Error fetching from Supermemory:', error);
      return {
        promises: [],
        goals: [],
        progress: [],
        blockers: [],
        recentInsights: []
      };
    }
  }

  /**
   * Add a single memory
   */
  private async addMemory(
    userId: string,
    content: string,
    type: string,
    metadata: any
  ): Promise<void> {
    const response = await fetch(`${this.apiUrl}/v1/memories`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        userId,
        content,
        type,
        metadata
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to add memory: ${response.statusText}`);
    }
  }

  /**
   * Format context for prompt injection
   */
  formatContextForPrompt(context: MemoryContext): string {
    let formatted = '';

    if (context.promises.length > 0) {
      formatted += '**Recent Promises:**\n';
      context.promises.forEach((p, i) => {
        formatted += `${i + 1}. ${p}\n`;
      });
      formatted += '\n';
    }

    if (context.goals.length > 0) {
      formatted += '**Active Goals:**\n';
      context.goals.forEach((g, i) => {
        formatted += `${i + 1}. ${g}\n`;
      });
      formatted += '\n';
    }

    if (context.blockers.length > 0) {
      formatted += '**Known Blockers:**\n';
      context.blockers.forEach((b, i) => {
        formatted += `${i + 1}. ${b}\n`;
      });
      formatted += '\n';
    }

    if (context.progress.length > 0) {
      formatted += '**Recent Progress:**\n';
      context.progress.forEach((p, i) => {
        formatted += `${i + 1}. ${p}\n`;
      });
    }

    return formatted || 'No recent context available.';
  }
}
