import Foundation

/// Configuration for You+ App
enum Config {
    // MARK: - Supabase Configuration
    static let supabaseURL = ProcessInfo.processInfo.environment["SUPABASE_URL"] ?? "https://your-project.supabase.co"
    static let supabaseAnonKey = ProcessInfo.processInfo.environment["SUPABASE_ANON_KEY"] ?? "your-anon-key"

    // MARK: - LiveKit Configuration
    static let livekitURL = ProcessInfo.processInfo.environment["LIVEKIT_URL"] ?? "wss://your-livekit-instance.livekit.cloud"

    // MARK: - Backend API
    static let backendURL = ProcessInfo.processInfo.environment["BACKEND_URL"] ?? "https://youplus-backend.workers.dev"

    // MARK: - App Configuration
    static let appBundleIdentifier = "com.youplus.accountability"
    static let voipPushType = "\(appBundleIdentifier).voip"

    // MARK: - Feature Flags
    static let enableVoiceRecording = true
    static let enableDeviceTools = true
    static let maxVoiceRecordingDuration: TimeInterval = 120 // 2 minutes

    // MARK: - Onboarding
    static let onboardingStepCount = 60
    static let requiredVoiceRecordings = 3
    static let minimumVoiceRecordingDuration: TimeInterval = 30 // 30 seconds
}
