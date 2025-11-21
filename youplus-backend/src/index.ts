/**
 * You+ Backend - Main Entry Point
 * Cloudflare Workers with Hono Framework
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { SupabaseService } from './db/supabase';
import { SupermemoryService } from './services/external/supermemory';
import { LiveKitService } from './services/external/livekit';
import { CallConfigService } from './features/call/services/call-config';
import { CallInitiatorService } from './features/call/services/call-initiator';
import { CallSchedulerService } from './features/call/services/scheduler';
import type { ApiResponse } from './types/database';

// Environment bindings for Cloudflare Workers
export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  LIVEKIT_API_KEY: string;
  LIVEKIT_API_SECRET: string;
  LIVEKIT_WS_URL: string;
  SUPERMEMORY_API_KEY: string;
  SUPERMEMORY_API_URL: string;
  APNS_KEY_ID: string;
  APNS_TEAM_ID: string;
  APNS_PRIVATE_KEY: string;
  APNS_BUNDLE_ID: string;
}

const app = new Hono<{ Bindings: Env }>();

// Middleware
app.use('*', cors());

// Health check
app.get('/', (c) => {
  return c.json({
    service: 'You+ Accountability Backend',
    version: '1.0.0',
    status: 'healthy'
  });
});

// Initialize services
function initializeServices(env: Env) {
  const supabase = new SupabaseService(env);
  const supermemory = new SupermemoryService({
    apiKey: env.SUPERMEMORY_API_KEY,
    apiUrl: env.SUPERMEMORY_API_URL
  });
  const livekitService = new LiveKitService(supabase, supermemory);
  const callConfigService = new CallConfigService(supabase, supermemory);
  const callInitiatorService = new CallInitiatorService(
    supabase,
    {
      apiKey: env.LIVEKIT_API_KEY,
      apiSecret: env.LIVEKIT_API_SECRET,
      wsUrl: env.LIVEKIT_WS_URL
    },
    {
      keyId: env.APNS_KEY_ID,
      teamId: env.APNS_TEAM_ID,
      privateKey: env.APNS_PRIVATE_KEY,
      bundleId: env.APNS_BUNDLE_ID
    }
  );
  const schedulerService = new CallSchedulerService(
    supabase,
    callConfigService,
    callInitiatorService
  );

  return {
    supabase,
    supermemory,
    livekitService,
    callConfigService,
    callInitiatorService,
    schedulerService
  };
}

// ==================== TRIGGER ENDPOINTS ====================

/**
 * POST /trigger/scheduled-calls
 * Cron-triggered endpoint for daily scheduled calls
 */
app.post('/trigger/scheduled-calls', async (c) => {
  try {
    const services = initializeServices(c.env);
    const stats = await services.schedulerService.processScheduledCalls();

    const response: ApiResponse = {
      success: true,
      data: stats,
      message: `Processed ${stats.callsInitiated} calls successfully, ${stats.callsFailed} failed`
    };

    return c.json(response);
  } catch (error) {
    const response: ApiResponse = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
    return c.json(response, 500);
  }
});

/**
 * POST /trigger/user/:userId/:callType
 * Manually trigger a call for a specific user
 */
app.post('/trigger/user/:userId/:callType', async (c) => {
  try {
    const userId = c.req.param('userId');
    const callType = c.req.param('callType') as 'daily' | 'emergency' | 'celebration' | 'check_in';
    const { milestone } = await c.req.json().catch(() => ({}));

    const services = initializeServices(c.env);
    const result = await services.schedulerService.triggerManualCall(
      userId,
      callType,
      milestone
    );

    const response: ApiResponse = {
      success: result.success,
      data: { callId: result.callId },
      message: result.success ? 'Call triggered successfully' : 'Failed to trigger call'
    };

    return c.json(response);
  } catch (error) {
    const response: ApiResponse = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
    return c.json(response, 500);
  }
});

// ==================== LIVEKIT ENDPOINTS ====================

/**
 * POST /livekit/initiate
 * Create LiveKit room and return credentials (called by agent)
 */
app.post('/livekit/initiate', async (c) => {
  try {
    const { userId, callType, milestone } = await c.req.json();

    const services = initializeServices(c.env);
    const callConfig = await services.callConfigService.generateCallConfig({
      userId,
      callType,
      milestone
    });

    // Create LiveKit room
    const result = await services.callInitiatorService.initiateCall(callConfig);

    const response: ApiResponse = {
      success: result.success,
      data: {
        callId: result.callId,
        livekitRoomName: callConfig.livekitRoomName,
        livekitToken: callConfig.livekitToken,
        systemPrompt: callConfig.systemPrompt,
        firstMessage: callConfig.firstMessage,
        voiceId: callConfig.voiceId,
        mood: callConfig.mood
      }
    };

    return c.json(response);
  } catch (error) {
    const response: ApiResponse = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
    return c.json(response, 500);
  }
});

/**
 * POST /webhook/livekit
 * Handle LiveKit webhook events
 */
app.post('/webhook/livekit', async (c) => {
  try {
    const event = await c.req.json();

    const services = initializeServices(c.env);
    await services.livekitService.handleWebhook(event);

    return c.json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    // Don't fail webhooks - just log and return success
    return c.json({ success: true });
  }
});

// ==================== CALL CONFIG ENDPOINT ====================

/**
 * POST /call/config
 * Generate call configuration with prompts
 */
app.post('/call/config', async (c) => {
  try {
    const { userId, callType, milestone, forceMood } = await c.req.json();

    const services = initializeServices(c.env);
    const callConfig = await services.callConfigService.generateCallConfig({
      userId,
      callType,
      milestone,
      forceMood
    });

    const response: ApiResponse = {
      success: true,
      data: callConfig
    };

    return c.json(response);
  } catch (error) {
    const response: ApiResponse = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
    return c.json(response, 500);
  }
});

// ==================== USER ENDPOINTS ====================

/**
 * GET /user/:userId
 * Get user profile with identity and status
 */
app.get('/user/:userId', async (c) => {
  try {
    const userId = c.req.param('userId');
    const services = initializeServices(c.env);
    const user = await services.supabase.getUserWithIdentity(userId);

    const response: ApiResponse = {
      success: true,
      data: user
    };

    return c.json(response);
  } catch (error) {
    const response: ApiResponse = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
    return c.json(response, 500);
  }
});

/**
 * GET /user/:userId/calls
 * Get call history for user
 */
app.get('/user/:userId/calls', async (c) => {
  try {
    const userId = c.req.param('userId');
    const limit = parseInt(c.req.query('limit') || '10');

    const services = initializeServices(c.env);
    const calls = await services.supabase.getCallHistory(userId, limit);

    const response: ApiResponse = {
      success: true,
      data: calls
    };

    return c.json(response);
  } catch (error) {
    const response: ApiResponse = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
    return c.json(response, 500);
  }
});

/**
 * GET /user/:userId/promises
 * Get pending promises for user
 */
app.get('/user/:userId/promises', async (c) => {
  try {
    const userId = c.req.param('userId');
    const services = initializeServices(c.env);
    const promises = await services.supabase.getPendingPromises(userId);

    const response: ApiResponse = {
      success: true,
      data: promises
    };

    return c.json(response);
  } catch (error) {
    const response: ApiResponse = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
    return c.json(response, 500);
  }
});

// ==================== CRON HANDLER ====================

export default {
  fetch: app.fetch,

  // Cron trigger for scheduled calls
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    const services = initializeServices(env);
    ctx.waitUntil(services.schedulerService.processScheduledCalls());
  }
};
