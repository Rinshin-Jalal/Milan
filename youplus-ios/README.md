# You+ iOS App

AI-powered accountability app with VoIP calling and psychological onboarding.

## Requirements
- iOS 16.0+
- Xcode 15.0+
- Swift 5.9+

## Setup
1. Open the project in Xcode
2. Configure Supabase credentials in `Config.swift`
3. Add your Apple Developer Team ID
4. Enable Push Notifications and Background Modes capabilities
5. Configure VoIP Push Notification certificate in Apple Developer Portal

## Key Features
- 60-step psychological onboarding
- VoIP push notifications with PKPushRegistry
- CallKit integration for native call UI
- LiveKit WebRTC for real-time audio
- Voice recording with AVAudioRecorder
- Supabase authentication and data storage

## Project Structure
```
YouPlus/
├── Models/          # Data models and onboarding definitions
├── Views/           # SwiftUI views
├── ViewModels/      # View models and business logic
├── Services/        # API, VoIP, CallKit, LiveKit services
└── Utils/           # Helpers and extensions
```
