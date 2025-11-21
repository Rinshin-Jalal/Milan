-- You+ Accountability App Database Schema
-- Supabase PostgreSQL Database

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    push_token TEXT,
    voip_push_token TEXT,
    subscription_status TEXT DEFAULT 'trial' CHECK (subscription_status IN ('trial', 'active', 'inactive', 'cancelled')),
    onboarding_completed BOOLEAN DEFAULT FALSE,
    call_window_start TIME DEFAULT '08:00:00',
    call_window_end TIME DEFAULT '10:00:00',
    timezone TEXT DEFAULT 'UTC',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Identity table - stores psychological profile from onboarding
CREATE TABLE IF NOT EXISTS identity (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    identity_name TEXT NOT NULL,
    daily_commitment TEXT NOT NULL,
    voice_commitment TEXT,
    voice_commitment_url TEXT,
    favorite_excuse TEXT,
    cartesia_voice_id TEXT,
    supermemory_user_id TEXT,
    onboarding_context JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Onboarding context structure:
-- {
--   "goal": "What they want to achieve",
--   "why_matters": "Deep reason for the goal",
--   "attempt_history": "Previous attempts and failures",
--   "cost_of_quitting": "What happens if they fail",
--   "identity_rebuild": "New identity they're building",
--   "commitment_level": "1-10 scale",
--   "voice_recordings": ["url1", "url2", "url3"],
--   "excuse_patterns": ["excuse1", "excuse2"],
--   "motivation_triggers": ["trigger1", "trigger2"]
-- }

-- Identity status - tracks current state and patterns
CREATE TABLE IF NOT EXISTS identity_status (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    current_streak_days INTEGER DEFAULT 0,
    longest_streak_days INTEGER DEFAULT 0,
    total_calls_completed INTEGER DEFAULT 0,
    total_calls_missed INTEGER DEFAULT 0,
    last_call_at TIMESTAMPTZ,
    last_call_successful BOOLEAN,
    success_rate DECIMAL(5,2) DEFAULT 0.00,
    pattern_profile JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Pattern profile structure:
-- {
--   "dominant_emotions": ["stressed", "motivated"],
--   "excuse_frequency": {"tired": 5, "busy": 3},
--   "best_call_times": ["08:00", "09:00"],
--   "response_patterns": {
--     "supportive_works_best": true,
--     "tough_love_effective": false
--   },
--   "emerging_patterns": ["calls better after exercise"],
--   "blockers": ["weekend mornings", "after late nights"]
-- }

-- Calls table - records of all accountability calls
CREATE TABLE IF NOT EXISTS calls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    call_type TEXT DEFAULT 'daily' CHECK (call_type IN ('daily', 'emergency', 'celebration', 'check_in')),
    call_mood TEXT CHECK (call_mood IN ('supportive', 'accountability', 'celebration', 'neutral')),
    conversation_id TEXT,
    livekit_room_name TEXT,
    call_uuid TEXT,
    transcript_json JSONB,
    duration_seconds INTEGER,
    call_successful BOOLEAN DEFAULT FALSE,
    call_answered BOOLEAN DEFAULT FALSE,
    insights JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ
);

-- Insights structure:
-- {
--   "promises_made": ["promise1", "promise2"],
--   "goals_mentioned": ["goal1"],
--   "blockers": ["blocker1"],
--   "sentiment": "positive|negative|neutral",
--   "excuses_used": ["excuse1"],
--   "commitment_level": 8,
--   "action_items": ["action1", "action2"]
-- }

-- Promises table - tracks commitments made during calls
CREATE TABLE IF NOT EXISTS promises (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    call_id UUID REFERENCES calls(id) ON DELETE SET NULL,
    promise_text TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'kept', 'broken', 'modified')),
    promise_date DATE NOT NULL,
    due_date DATE,
    kept_at TIMESTAMPTZ,
    broken_at TIMESTAMPTZ,
    excuse_text TEXT,
    follow_up_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Call attempts table - tracks retry logic
CREATE TABLE IF NOT EXISTS call_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    call_id UUID REFERENCES calls(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL,
    attempt_status TEXT CHECK (attempt_status IN ('initiated', 'ringing', 'answered', 'failed', 'timeout')),
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_push_token ON users(push_token);
CREATE INDEX IF NOT EXISTS idx_users_subscription ON users(subscription_status);
CREATE INDEX IF NOT EXISTS idx_identity_user_id ON identity(user_id);
CREATE INDEX IF NOT EXISTS idx_identity_status_user_id ON identity_status(user_id);
CREATE INDEX IF NOT EXISTS idx_calls_user_id ON calls(user_id);
CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls(created_at);
CREATE INDEX IF NOT EXISTS idx_promises_user_id ON promises(user_id);
CREATE INDEX IF NOT EXISTS idx_promises_status ON promises(status);
CREATE INDEX IF NOT EXISTS idx_promises_date ON promises(promise_date);

-- Row Level Security (RLS) Policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE promises ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_attempts ENABLE ROW LEVEL SECURITY;

-- Users can only read/update their own data
CREATE POLICY users_policy ON users
    FOR ALL USING (auth.uid() = id);

CREATE POLICY identity_policy ON identity
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY identity_status_policy ON identity_status
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY calls_policy ON calls
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY promises_policy ON promises
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY call_attempts_policy ON call_attempts
    FOR ALL USING (auth.uid() = user_id);

-- Functions for automatic timestamp updates
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_identity_updated_at BEFORE UPDATE ON identity
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_identity_status_updated_at BEFORE UPDATE ON identity_status
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_promises_updated_at BEFORE UPDATE ON promises
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
