import Foundation
import Supabase

/// Supabase authentication and database service
class SupabaseService {
    static let shared = SupabaseService()

    private let client: SupabaseClient

    private init() {
        client = SupabaseClient(
            supabaseURL: URL(string: Config.supabaseURL)!,
            supabaseKey: Config.supabaseAnonKey
        )
    }

    // MARK: - Authentication

    /// Sign up with email and password
    func signUp(email: String, password: String) async throws -> User {
        let response = try await client.auth.signUp(
            email: email,
            password: password
        )

        guard let user = response.user else {
            throw SupabaseError.authenticationFailed
        }

        return user
    }

    /// Sign in with email and password
    func signIn(email: String, password: String) async throws -> User {
        let response = try await client.auth.signIn(
            email: email,
            password: password
        )

        return response.user
    }

    /// Sign out
    func signOut() async throws {
        try await client.auth.signOut()
    }

    /// Get current user ID
    func getCurrentUserId() async -> String? {
        return try? await client.auth.session.user.id.uuidString
    }

    // MARK: - User Profile

    /// Create user profile after signup
    func createUserProfile(userId: String) async throws {
        try await client.database
            .from("users")
            .insert([
                "id": userId,
                "onboarding_completed": false,
                "subscription_status": "trial"
            ])
            .execute()
    }

    /// Update VoIP push token
    func updateVoIPToken(userId: String, token: String) async throws {
        try await client.database
            .from("users")
            .update([
                "voip_push_token": token
            ])
            .eq("id", userId)
            .execute()
    }

    // MARK: - Onboarding

    /// Save onboarding data
    func saveOnboardingData(userId: String, data: OnboardingData) async throws {
        // Create identity record
        try await client.database
            .from("identity")
            .insert([
                "user_id": userId,
                "identity_name": data.identityName ?? "",
                "daily_commitment": data.dailyCommitment ?? "",
                "favorite_excuse": data.favoriteExcuse,
                "onboarding_context": [
                    "goal": data.goal,
                    "why_matters": data.whyItMatters,
                    "commitment_level": 8,
                    "voice_recordings": data.voiceRecordings
                ]
            ])
            .execute()

        // Create identity_status record
        try await client.database
            .from("identity_status")
            .insert([
                "user_id": userId,
                "current_streak_days": 0,
                "total_calls_completed": 0,
                "pattern_profile": [:]
            ])
            .execute()

        // Mark onboarding as complete
        try await client.database
            .from("users")
            .update([
                "onboarding_completed": true
            ])
            .eq("id", userId)
            .execute()
    }

    /// Upload voice recording
    func uploadVoiceRecording(userId: String, audioData: Data, stepId: Int) async throws -> String {
        let fileName = "\(userId)/onboarding/step_\(stepId)_\(UUID().uuidString).m4a"

        let response = try await client.storage
            .from("voice-recordings")
            .upload(
                path: fileName,
                file: audioData,
                options: FileOptions(
                    contentType: "audio/m4a"
                )
            )

        // Get public URL
        let publicURL = try client.storage
            .from("voice-recordings")
            .getPublicURL(path: fileName)

        return publicURL.absoluteString
    }

    // MARK: - User Data

    /// Get user with identity and status
    func getUserProfile(userId: String) async throws -> UserProfile {
        let response: [UserProfile] = try await client.database
            .from("users")
            .select("""
                *,
                identity (*),
                identity_status (*)
            """)
            .eq("id", userId)
            .execute()
            .value

        guard let profile = response.first else {
            throw SupabaseError.userNotFound
        }

        return profile
    }

    /// Get call history
    func getCallHistory(userId: String, limit: Int = 10) async throws -> [CallRecord] {
        let response: [CallRecord] = try await client.database
            .from("calls")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", ascending: false)
            .limit(limit)
            .execute()
            .value

        return response
    }

    /// Get pending promises
    func getPendingPromises(userId: String) async throws -> [PromiseRecord] {
        let response: [PromiseRecord] = try await client.database
            .from("promises")
            .select("*")
            .eq("user_id", userId)
            .eq("status", "pending")
            .order("promise_date", ascending: true)
            .execute()
            .value

        return response
    }
}

// MARK: - Models
struct UserProfile: Codable {
    let id: String
    let onboardingCompleted: Bool
    let subscriptionStatus: String
    let identity: IdentityRecord?
    let identityStatus: IdentityStatusRecord?
}

struct IdentityRecord: Codable {
    let identityName: String
    let dailyCommitment: String
    let favoriteExcuse: String?
}

struct IdentityStatusRecord: Codable {
    let currentStreakDays: Int
    let totalCallsCompleted: Int
    let successRate: Double
}

struct CallRecord: Codable {
    let id: String
    let callType: String
    let callSuccessful: Bool
    let durationSeconds: Int?
    let createdAt: String
}

struct PromiseRecord: Codable {
    let id: String
    let promiseText: String
    let status: String
    let promiseDate: String
}

// MARK: - Errors
enum SupabaseError: Error {
    case authenticationFailed
    case userNotFound
    case uploadFailed
}
