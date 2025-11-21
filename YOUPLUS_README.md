# You+ - AI-Powered Accountability App

**Daily accountability through AI-powered voice calls that hold you to your commitments.**

## 🎯 System Overview

You+ is a production-grade accountability system with three main components:

1. **iOS App (Swift/SwiftUI)** - VoIP calls, psychological onboarding, real-time audio
2. **Backend (Cloudflare Workers + TypeScript)** - Call orchestration, prompt engine, API
3. **Python LiveKit Agent** - Voice AI conversation engine (STT, LLM, TTS, VAD)

## 📁 Project Structure

```
youplus-backend/          # Cloudflare Workers backend
├── src/
│   ├── db/              # Supabase client and schema
│   ├── features/        # Feature modules (calls, etc.)
│   ├── services/        # External services (LiveKit, Supermemory)
│   └── index.ts         # Main API endpoints
├── package.json
├── wrangler.toml
└── tsconfig.json

youplus-agent/           # Python LiveKit Agent
├── src/
│   ├── services/       # Supermemory, conversation manager, device tools
│   └── main.py         # Agent entry point
├── requirements.txt
└── .env.example

youplus-ios/            # iOS Swift/SwiftUI App
├── YouPlus/
│   ├── Models/         # Data models, onboarding definitions
│   ├── Services/       # VoIP, CallKit, LiveKit, Supabase
│   ├── Views/          # SwiftUI views
│   └── ViewModels/     # View models
├── Package.swift
└── README.md
```

## 🚀 Quick Start

### Prerequisites

- **Backend**: Node.js 18+, Wrangler CLI
- **Agent**: Python 3.9+
- **iOS**: Xcode 15+, iOS 16+
- **Services**: Supabase, LiveKit Cloud, OpenAI API, Cartesia API, Supermemory

### 1. Setup Backend

```bash
cd youplus-backend
npm install

# Configure environment variables
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
wrangler secret put LIVEKIT_API_KEY
wrangler secret put LIVEKIT_API_SECRET
wrangler secret put LIVEKIT_WS_URL
wrangler secret put OPENAI_API_KEY
wrangler secret put SUPERMEMORY_API_KEY
wrangler secret put APNS_KEY_ID
wrangler secret put APNS_TEAM_ID
wrangler secret put APNS_PRIVATE_KEY

# Deploy
wrangler deploy
```

### 2. Setup Database

```bash
# Run Supabase schema
psql -h your-project.supabase.co -U postgres -d postgres -f youplus-backend/src/db/schema.sql
```

### 3. Setup Python Agent

```bash
cd youplus-agent
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your credentials

# Run agent
python src/main.py start
```

### 4. Setup iOS App

1. Open `youplus-ios/Package.swift` in Xcode
2. Configure Bundle Identifier and Team ID
3. Enable capabilities:
   - Push Notifications
   - Background Modes (Voice over IP, Audio)
   - CallKit
4. Configure Supabase credentials in `Config.swift`
5. Build and run on device (VoIP requires real device)

## 🗄️ Database Schema

### Core Tables

- **users** - User profiles, push tokens, subscription status
- **identity** - Psychological profile from onboarding
- **identity_status** - Current streaks, patterns, metrics
- **calls** - Call records with transcripts and insights
- **promises** - Commitments made during calls
- **call_attempts** - Retry tracking

## 🎙️ Voice Pipeline

```
User Speech → Cartesia Ink (STT) → GPT-4o-mini (LLM) → Cartesia Sonic-3 (TTS) → User Hears AI
```

**Components:**
- **STT**: Cartesia Ink for real-time speech-to-text
- **LLM**: OpenAI GPT-4o-mini with personalized prompts
- **TTS**: Cartesia Sonic-3 with user's cloned voice
- **VAD**: Silero VAD for voice activity detection

## 🧠 Prompt Engine

The prompt engine generates personalized system prompts with **40% token optimization**:

1. **Base Prompt** - Mood-specific (supportive/accountability/celebration)
2. **Core Identity** - Identity name, daily commitment
3. **Behavioral Intelligence** - Streak, success rate, patterns
4. **Onboarding Context** - Goals, motivations, excuses
5. **Pattern Profile** - Dominant emotions, blockers
6. **Memory Context** - Recent promises from Supermemory

**Mood Selection Logic:**
- Success rate < 40% → Supportive mood
- Success rate 40-80% → Accountability mood
- Success rate > 80% → Celebration mood

## 📱 iOS Key Features

### VoIP Push Notifications
- Uses `PKPushRegistry` for VoIP push
- Reports calls to CallKit for native UI
- Connects to LiveKit WebRTC room on answer

### 60-Step Onboarding
Six psychological phases:
1. **Warning/Initiation** - Set expectations
2. **Excuse Discovery** - Identify patterns
3. **Pattern Analysis** - Past failures
4. **Identity Rebuild** - New identity
5. **Commitment System** - Daily commitment, voice recordings
6. **Final Oath** - Voice commitment

### CallKit Integration
- Native iOS call interface
- Audio session management
- Call accept/reject handling

### LiveKit WebRTC
- Real-time audio streaming
- Device tool integration (vibrate, flash, sounds)
- Data channel for agent commands

## 🔌 API Endpoints

### Trigger Endpoints
- `POST /trigger/scheduled-calls` - Cron-triggered daily calls
- `POST /trigger/user/:userId/:callType` - Manual call trigger

### LiveKit Endpoints
- `POST /livekit/initiate` - Create room and return credentials
- `POST /webhook/livekit` - Handle LiveKit events

### User Endpoints
- `GET /user/:userId` - Get user profile
- `GET /user/:userId/calls` - Get call history
- `GET /user/:userId/promises` - Get pending promises

## 🔄 Call Flow

1. **Scheduler** runs daily cron job
2. **Backend** queries eligible users (in call window, active subscription)
3. **Call Config** generates personalized prompts using prompt engine
4. **LiveKit** creates room and generates JWT token
5. **VoIP Push** sent to iOS device
6. **CallKit** displays native call UI
7. **User answers** → iOS connects to LiveKit room
8. **Agent joins** room and starts voice pipeline
9. **Conversation** happens with AI accountability coach
10. **Post-processing** extracts insights, updates streaks, stores to Supermemory

## 🎯 Streak Calculation

- Call within 24 hours of last call → Increment streak
- Call after 24 hours → Reset streak to 1
- Missed call → Reset streak to 0

## 🔧 Configuration

### Backend Environment Variables
```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_key
LIVEKIT_API_KEY=your_key
LIVEKIT_API_SECRET=your_secret
LIVEKIT_WS_URL=wss://your-instance.livekit.cloud
OPENAI_API_KEY=your_key
SUPERMEMORY_API_KEY=your_key
APNS_KEY_ID=your_key_id
APNS_TEAM_ID=your_team_id
APNS_PRIVATE_KEY=your_private_key
```

### Agent Environment Variables
```bash
LIVEKIT_URL=wss://your-instance.livekit.cloud
LIVEKIT_API_KEY=your_key
LIVEKIT_API_SECRET=your_secret
OPENAI_API_KEY=your_key
CARTESIA_API_KEY=your_key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_key
SUPERMEMORY_API_KEY=your_key
```

## 📊 Post-Call Analytics

After each call, the agent:
1. Analyzes transcript with GPT-4o-mini
2. Extracts structured insights (promises, goals, blockers, sentiment)
3. Stores insights to Supermemory for future context
4. Creates promise records in database
5. Updates pattern profile with excuse frequency
6. Updates streak and success rate

## 🛠️ Device Tools

The agent can trigger iOS device actions:
- **Vibrate** - Get user's attention
- **Flash Screen** - Visual attention grabber
- **Play Sound** - Alert, success, or warning sounds
- **Update UI** - Show promise input, highlight text

## 📦 External Services

1. **Supabase** - PostgreSQL database + authentication
2. **LiveKit Cloud** - WebRTC infrastructure
3. **OpenAI** - GPT-4o-mini for conversations and analysis
4. **Cartesia** - Voice cloning, STT (Ink), TTS (Sonic-3)
5. **Supermemory** - Persistent memory storage
6. **Apple APNs** - VoIP push notifications

## 🔒 Security

- Row Level Security (RLS) enabled on all tables
- Service role key used by backend only
- JWT tokens for LiveKit rooms (short-lived)
- VoIP push tokens encrypted in transit
- Audio recordings stored in Supabase Storage with access policies

## 📈 Monitoring

- Backend logs via Cloudflare Workers logs
- Agent logs via Python logging
- LiveKit analytics dashboard
- Supabase database logs
- Call success rate metrics in `identity_status`

## 🐛 Troubleshooting

### VoIP Push Not Working
- Ensure VoIP certificate configured in Apple Developer Portal
- Check push token uploaded to backend
- Verify APNs credentials in backend environment

### Agent Not Joining Room
- Check LiveKit credentials
- Verify room exists before agent connects
- Check agent logs for connection errors

### Audio Issues
- Verify microphone permissions on iOS
- Check audio session configuration
- Ensure LiveKit audio tracks published

## 📝 License

Proprietary - All Rights Reserved

## 🤝 Contributing

This is a private project. For questions or issues, contact the development team.

---

**Built with** ❤️ **for accountability and personal growth**
