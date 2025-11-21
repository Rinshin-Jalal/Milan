// Database type definitions for You+ Accountability App

export interface User {
  id: string;
  push_token?: string;
  voip_push_token?: string;
  subscription_status: 'trial' | 'active' | 'inactive' | 'cancelled';
  onboarding_completed: boolean;
  call_window_start: string; // TIME format "HH:MM:SS"
  call_window_end: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface OnboardingContext {
  goal: string;
  why_matters: string;
  attempt_history: string;
  cost_of_quitting: string;
  identity_rebuild: string;
  commitment_level: number;
  voice_recordings: string[];
  excuse_patterns: string[];
  motivation_triggers: string[];
  [key: string]: any;
}

export interface Identity {
  id: string;
  user_id: string;
  identity_name: string;
  daily_commitment: string;
  voice_commitment?: string;
  voice_commitment_url?: string;
  favorite_excuse?: string;
  cartesia_voice_id?: string;
  supermemory_user_id?: string;
  onboarding_context: OnboardingContext;
  created_at: string;
  updated_at: string;
}

export interface PatternProfile {
  dominant_emotions: string[];
  excuse_frequency: Record<string, number>;
  best_call_times: string[];
  response_patterns: {
    supportive_works_best: boolean;
    tough_love_effective: boolean;
  };
  emerging_patterns: string[];
  blockers: string[];
  [key: string]: any;
}

export interface IdentityStatus {
  id: string;
  user_id: string;
  current_streak_days: number;
  longest_streak_days: number;
  total_calls_completed: number;
  total_calls_missed: number;
  last_call_at?: string;
  last_call_successful?: boolean;
  success_rate: number;
  pattern_profile: PatternProfile;
  created_at: string;
  updated_at: string;
}

export interface CallInsights {
  promises_made: string[];
  goals_mentioned: string[];
  blockers: string[];
  sentiment: 'positive' | 'negative' | 'neutral';
  excuses_used: string[];
  commitment_level: number;
  action_items: string[];
  [key: string]: any;
}

export interface Call {
  id: string;
  user_id: string;
  call_type: 'daily' | 'emergency' | 'celebration' | 'check_in';
  call_mood?: 'supportive' | 'accountability' | 'celebration' | 'neutral';
  conversation_id?: string;
  livekit_room_name?: string;
  call_uuid?: string;
  transcript_json?: any;
  duration_seconds?: number;
  call_successful: boolean;
  call_answered: boolean;
  insights: CallInsights;
  created_at: string;
  ended_at?: string;
}

export interface Promise {
  id: string;
  user_id: string;
  call_id?: string;
  promise_text: string;
  status: 'pending' | 'kept' | 'broken' | 'modified';
  promise_date: string; // DATE format
  due_date?: string;
  kept_at?: string;
  broken_at?: string;
  excuse_text?: string;
  follow_up_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface CallAttempt {
  id: string;
  user_id: string;
  call_id: string;
  attempt_number: number;
  attempt_status: 'initiated' | 'ringing' | 'answered' | 'failed' | 'timeout';
  error_message?: string;
  created_at: string;
}

// Combined types for queries
export interface UserWithIdentity extends User {
  identity?: Identity;
  identity_status?: IdentityStatus;
}

export interface CallWithUser extends Call {
  user?: User;
  identity?: Identity;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Call configuration types
export interface CallConfig {
  userId: string;
  callType: Call['call_type'];
  mood: Call['call_mood'];
  systemPrompt: string;
  firstMessage: string;
  voiceId: string;
  supermemoryUserId?: string;
  callUUID: string;
  livekitRoomName: string;
  livekitToken: string;
}

// Mood determination
export type MoodType = 'supportive' | 'accountability' | 'celebration';

export interface MoodConfig {
  type: MoodType;
  systemPromptAdditions: string;
  tone: string;
  approach: string;
}
