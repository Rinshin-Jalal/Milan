# You+ Deployment and Testing Guide

Complete guide for deploying and testing the You+ accountability app in production.

## 📋 Pre-Deployment Checklist

### 1. External Services Setup

#### Supabase
- [ ] Create Supabase project
- [ ] Run database schema (`schema.sql`)
- [ ] Configure authentication settings
- [ ] Enable Row Level Security
- [ ] Create storage bucket for voice recordings
- [ ] Configure storage policies
- [ ] Get project URL and service role key

#### LiveKit Cloud
- [ ] Create LiveKit Cloud account
- [ ] Create project
- [ ] Get API key and secret
- [ ] Get WebSocket URL
- [ ] Configure webhooks (point to backend `/webhook/livekit`)
- [ ] Enable recording (optional)

#### OpenAI
- [ ] Create OpenAI account
- [ ] Get API key
- [ ] Enable GPT-4o-mini model access
- [ ] Set up billing

#### Cartesia
- [ ] Create Cartesia account
- [ ] Get API key
- [ ] Test voice cloning API
- [ ] Configure Sonic-3 TTS access

#### Supermemory
- [ ] Create Supermemory account
- [ ] Get API key
- [ ] Configure memory storage

#### Apple Developer
- [ ] Create App ID with Push Notifications capability
- [ ] Create VoIP Services Certificate
- [ ] Download certificate and convert to .p8 key
- [ ] Get Key ID and Team ID
- [ ] Configure provisioning profile

## 🚀 Backend Deployment

### Step 1: Install Dependencies

```bash
cd youplus-backend
npm install
```

### Step 2: Configure Wrangler

Update `wrangler.toml`:
```toml
name = "youplus-backend-production"
main = "src/index.ts"
compatibility_date = "2024-01-01"

[triggers]
crons = ["0 8 * * *"]  # Adjust timezone as needed
```

### Step 3: Set Secrets

```bash
# Supabase
wrangler secret put SUPABASE_URL
# Enter: https://xxxxx.supabase.co

wrangler secret put SUPABASE_SERVICE_ROLE_KEY
# Enter: your_service_role_key

# LiveKit
wrangler secret put LIVEKIT_API_KEY
wrangler secret put LIVEKIT_API_SECRET
wrangler secret put LIVEKIT_WS_URL
# Enter: wss://xxxxx.livekit.cloud

# OpenAI
wrangler secret put OPENAI_API_KEY

# Cartesia
wrangler secret put CARTESIA_API_KEY

# Supermemory
wrangler secret put SUPERMEMORY_API_KEY
wrangler secret put SUPERMEMORY_API_URL
# Enter: https://api.supermemory.ai

# APNs
wrangler secret put APNS_KEY_ID
wrangler secret put APNS_TEAM_ID
wrangler secret put APNS_PRIVATE_KEY
# Enter: multiline .p8 key content
wrangler secret put APNS_BUNDLE_ID
# Enter: com.youplus.accountability
```

### Step 4: Deploy

```bash
# Test locally first
wrangler dev

# Deploy to production
wrangler deploy --env production

# Get deployment URL
wrangler deployments list
```

### Step 5: Configure Cron Triggers

```bash
# View cron triggers
wrangler triggers

# Test cron manually
curl -X POST https://your-worker.workers.dev/trigger/scheduled-calls \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

## 🐍 Agent Deployment

### Step 1: Setup Python Environment

```bash
cd youplus-agent
python3 -m venv venv
source venv/bin/activate

pip install -r requirements.txt
```

### Step 2: Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:
```bash
LIVEKIT_URL=wss://xxxxx.livekit.cloud
LIVEKIT_API_KEY=your_key
LIVEKIT_API_SECRET=your_secret
OPENAI_API_KEY=your_key
CARTESIA_API_KEY=your_key
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_key
SUPERMEMORY_API_KEY=your_key
SUPERMEMORY_API_URL=https://api.supermemory.ai
BACKEND_API_URL=https://your-worker.workers.dev
```

### Step 3: Run Agent

```bash
# Development
python src/main.py start

# Production (with process manager)
pm2 start src/main.py --interpreter python3 --name youplus-agent

# Or use systemd service
sudo cp youplus-agent.service /etc/systemd/system/
sudo systemctl enable youplus-agent
sudo systemctl start youplus-agent
```

### Step 4: Monitor Agent

```bash
# Check logs
pm2 logs youplus-agent

# Or systemd logs
journalctl -u youplus-agent -f
```

## 📱 iOS App Deployment

### Step 1: Configure Project

1. Open `youplus-ios/Package.swift` in Xcode
2. Update Bundle Identifier: `com.youplus.accountability`
3. Select Development Team
4. Configure signing & capabilities

### Step 2: Enable Capabilities

**Push Notifications:**
- Enable "Push Notifications" capability
- Ensure VoIP certificate is configured

**Background Modes:**
- Enable "Voice over IP"
- Enable "Audio, AirPlay, and Picture in Picture"

**CallKit:**
- Add Privacy descriptions in Info.plist:
  - `NSMicrophoneUsageDescription`
  - `NSPhotoLibraryUsageDescription` (for avatars)

### Step 3: Configure Environment

Edit `Config.swift`:
```swift
static let supabaseURL = "https://xxxxx.supabase.co"
static let supabaseAnonKey = "your_anon_key"
static let livekitURL = "wss://xxxxx.livekit.cloud"
static let backendURL = "https://your-worker.workers.dev"
static let appBundleIdentifier = "com.youplus.accountability"
```

### Step 4: Build and Archive

```bash
# Build for device
xcodebuild -scheme YouPlus -configuration Release -destination generic/platform=iOS

# Archive
xcodebuild archive -scheme YouPlus -archivePath YouPlus.xcarchive

# Export IPA
xcodebuild -exportArchive -archivePath YouPlus.xcarchive -exportPath ./build -exportOptionsPlist ExportOptions.plist
```

### Step 5: Upload to App Store Connect

1. Open Xcode
2. Product → Archive
3. Distribute App → App Store Connect
4. Upload
5. Configure TestFlight
6. Submit for review

## 🧪 Testing

### Unit Tests

#### Backend
```bash
cd youplus-backend
npm test
```

#### Agent
```bash
cd youplus-agent
pytest tests/
```

### Integration Testing

#### Test Call Flow

```bash
# Trigger test call for user
curl -X POST https://your-worker.workers.dev/trigger/user/USER_ID/daily \
  -H "Content-Type: application/json"

# Check call was created
curl https://your-worker.workers.dev/user/USER_ID/calls
```

#### Test VoIP Push

```bash
# Use Houston CLI tool
houston apns push \
  --certificate youplus_voip.p8 \
  --key-id YOUR_KEY_ID \
  --team-id YOUR_TEAM_ID \
  --bundle-id com.youplus.accountability.voip \
  --token DEVICE_PUSH_TOKEN \
  --payload '{"callUUID":"test-uuid","livekitRoomName":"test-room"}'
```

#### Test LiveKit Connection

```bash
# Test agent connection
python src/main.py dev --room test-room --token TEST_TOKEN
```

### End-to-End Testing

1. **Onboarding Flow**
   - Sign up new user
   - Complete all 60 steps
   - Record 3 voice samples
   - Verify data saved to Supabase

2. **Scheduled Call**
   - Set user call window to current time
   - Wait for cron trigger
   - Verify VoIP push received
   - Answer call in iOS app
   - Have conversation with AI
   - Verify call recorded in database

3. **Manual Call Trigger**
   - Trigger emergency call via API
   - Verify call received
   - Test device tools (vibrate, flash)
   - End call
   - Verify insights extracted

4. **Post-Call Processing**
   - Check transcript stored
   - Verify promises created
   - Check streak updated
   - Verify Supermemory storage

## 📊 Monitoring and Observability

### Backend Monitoring

```bash
# View logs
wrangler tail

# Check analytics
wrangler analytics --since 1h
```

### Agent Monitoring

```bash
# Check agent status
pm2 status

# View logs
pm2 logs youplus-agent --lines 100

# Monitor resources
pm2 monit
```

### Database Monitoring

```sql
-- Check active users
SELECT COUNT(*) FROM users WHERE onboarding_completed = true;

-- Check call success rate
SELECT
  AVG(CASE WHEN call_successful THEN 1 ELSE 0 END) as success_rate,
  COUNT(*) as total_calls
FROM calls
WHERE created_at > NOW() - INTERVAL '7 days';

-- Check average streak
SELECT AVG(current_streak_days) FROM identity_status;
```

### LiveKit Monitoring

- Dashboard: https://cloud.livekit.io
- Check active rooms
- Monitor bandwidth usage
- Review call quality metrics

## 🚨 Error Handling

### Common Issues

**1. VoIP Push Not Delivered**
- Check APNs certificate expiration
- Verify push token format
- Test with Houston CLI
- Check device not in Do Not Disturb

**2. Agent Not Joining Room**
- Verify LiveKit credentials
- Check room exists before agent connects
- Ensure proper WebSocket connection
- Review agent logs

**3. Database Connection Errors**
- Check Supabase status
- Verify service role key
- Review RLS policies
- Check connection pooling

**4. Call Quality Issues**
- Monitor LiveKit bandwidth
- Check audio encoding settings
- Verify VAD sensitivity
- Review network conditions

## 🔄 Rollback Procedure

### Backend Rollback

```bash
# List deployments
wrangler deployments list

# Rollback to previous deployment
wrangler rollback --deployment-id PREVIOUS_ID
```

### Agent Rollback

```bash
# Stop current agent
pm2 stop youplus-agent

# Checkout previous version
git checkout PREVIOUS_COMMIT

# Restart agent
pm2 restart youplus-agent
```

### Database Rollback

```sql
-- Restore from Supabase backup
-- Go to Supabase Dashboard → Database → Backups → Restore
```

## 📈 Scaling Considerations

### Backend Scaling
- Cloudflare Workers auto-scale
- Monitor request duration
- Consider rate limiting per user
- Optimize database queries

### Agent Scaling
- Run multiple agent instances
- Use load balancer for LiveKit
- Scale vertically for audio processing
- Consider GPU for TTS/STT

### Database Scaling
- Use Supabase connection pooling
- Add indexes for frequent queries
- Archive old call records
- Consider read replicas

## 🔒 Security Best Practices

1. **Rotate secrets regularly** (every 90 days)
2. **Use least privilege** for service accounts
3. **Enable audit logging** in Supabase
4. **Monitor for unusual activity** (spike in calls)
5. **Encrypt sensitive data** in transit and at rest
6. **Regular security audits** of dependencies

## 📝 Post-Deployment Checklist

- [ ] Backend deployed and responding
- [ ] Agent running and joining rooms
- [ ] iOS app uploaded to TestFlight
- [ ] Cron job triggering correctly
- [ ] VoIP push notifications working
- [ ] LiveKit webhook configured
- [ ] Monitoring and alerts set up
- [ ] Database backups enabled
- [ ] Documentation updated
- [ ] Team notified of deployment

---

**Need help?** Contact the DevOps team or check internal wiki for more details.
