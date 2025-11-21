import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { User, Identity, IdentityStatus, Call, Promise, CallAttempt } from '../types/database';

// Database interface for type safety
export interface Database {
  public: {
    Tables: {
      users: {
        Row: User;
        Insert: Omit<User, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<User, 'id'>>;
      };
      identity: {
        Row: Identity;
        Insert: Omit<Identity, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Identity, 'id'>>;
      };
      identity_status: {
        Row: IdentityStatus;
        Insert: Omit<IdentityStatus, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<IdentityStatus, 'id'>>;
      };
      calls: {
        Row: Call;
        Insert: Omit<Call, 'id' | 'created_at'>;
        Update: Partial<Omit<Call, 'id'>>;
      };
      promises: {
        Row: Promise;
        Insert: Omit<Promise, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Promise, 'id'>>;
      };
      call_attempts: {
        Row: CallAttempt;
        Insert: Omit<CallAttempt, 'id' | 'created_at'>;
        Update: Partial<Omit<CallAttempt, 'id'>>;
      };
    };
  };
}

export function createSupabaseClient(env: any): SupabaseClient<Database> {
  return createClient<Database>(
    env.SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  );
}

// Helper functions for common database operations
export class SupabaseService {
  private client: SupabaseClient<Database>;

  constructor(env: any) {
    this.client = createSupabaseClient(env);
  }

  // User operations
  async getUser(userId: string) {
    const { data, error } = await this.client
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) throw error;
    return data;
  }

  async getUserWithIdentity(userId: string) {
    const { data, error } = await this.client
      .from('users')
      .select(`
        *,
        identity (*),
        identity_status (*)
      `)
      .eq('id', userId)
      .single();

    if (error) throw error;
    return data;
  }

  // Get eligible users for scheduled calls
  async getEligibleUsersForCalls() {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 8); // HH:MM:SS format

    const { data, error } = await this.client
      .from('users')
      .select(`
        *,
        identity (*),
        identity_status (*)
      `)
      .eq('subscription_status', 'active')
      .eq('onboarding_completed', true)
      .lte('call_window_start', currentTime)
      .gte('call_window_end', currentTime);

    if (error) throw error;
    return data || [];
  }

  // Identity operations
  async getIdentity(userId: string) {
    const { data, error } = await this.client
      .from('identity')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) throw error;
    return data;
  }

  async getIdentityStatus(userId: string) {
    const { data, error } = await this.client
      .from('identity_status')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) throw error;
    return data;
  }

  async updateStreakAfterCall(userId: string, callSuccessful: boolean) {
    const status = await this.getIdentityStatus(userId);
    const lastCallAt = status.last_call_at ? new Date(status.last_call_at) : null;
    const now = new Date();

    let newStreakDays = status.current_streak_days;

    if (callSuccessful) {
      // Check if within 24 hours
      if (lastCallAt && (now.getTime() - lastCallAt.getTime()) < 24 * 60 * 60 * 1000) {
        newStreakDays += 1;
      } else {
        newStreakDays = 1; // Reset to 1
      }
    } else {
      newStreakDays = 0; // Missed call, reset streak
    }

    const totalCalls = callSuccessful
      ? status.total_calls_completed + 1
      : status.total_calls_completed;

    const totalMissed = !callSuccessful
      ? status.total_calls_missed + 1
      : status.total_calls_missed;

    const totalAttempts = totalCalls + totalMissed;
    const successRate = totalAttempts > 0 ? (totalCalls / totalAttempts) * 100 : 0;

    const { data, error } = await this.client
      .from('identity_status')
      .update({
        current_streak_days: newStreakDays,
        longest_streak_days: Math.max(newStreakDays, status.longest_streak_days),
        total_calls_completed: totalCalls,
        total_calls_missed: totalMissed,
        last_call_at: now.toISOString(),
        last_call_successful: callSuccessful,
        success_rate: successRate
      })
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Call operations
  async createCall(call: Database['public']['Tables']['calls']['Insert']) {
    const { data, error } = await this.client
      .from('calls')
      .insert(call)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateCall(callId: string, updates: Database['public']['Tables']['calls']['Update']) {
    const { data, error } = await this.client
      .from('calls')
      .update(updates)
      .eq('id', callId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getCallHistory(userId: string, limit: number = 10) {
    const { data, error } = await this.client
      .from('calls')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data || [];
  }

  // Promise operations
  async createPromise(promise: Database['public']['Tables']['promises']['Insert']) {
    const { data, error } = await this.client
      .from('promises')
      .insert(promise)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getPendingPromises(userId: string) {
    const { data, error } = await this.client
      .from('promises')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'pending')
      .order('promise_date', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  async updatePromiseStatus(
    promiseId: string,
    status: 'kept' | 'broken',
    excuseText?: string
  ) {
    const updates: any = { status };

    if (status === 'kept') {
      updates.kept_at = new Date().toISOString();
    } else if (status === 'broken') {
      updates.broken_at = new Date().toISOString();
      if (excuseText) updates.excuse_text = excuseText;
    }

    const { data, error } = await this.client
      .from('promises')
      .update(updates)
      .eq('id', promiseId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Call attempt tracking
  async createCallAttempt(attempt: Database['public']['Tables']['call_attempts']['Insert']) {
    const { data, error } = await this.client
      .from('call_attempts')
      .insert(attempt)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
}
