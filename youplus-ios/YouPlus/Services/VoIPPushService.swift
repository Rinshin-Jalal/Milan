import Foundation
import PushKit
import CallKit

/// Handles VoIP push notifications for incoming accountability calls
class VoIPPushService: NSObject {
    static let shared = VoIPPushService()

    private let voipRegistry = PKPushRegistry(queue: .main)
    private let callManager = CallManager.shared
    private var pushToken: String?

    override private init() {
        super.init()
        setupVoIP()
    }

    /// Setup VoIP push notifications
    private func setupVoIP() {
        voipRegistry.delegate = self
        voipRegistry.desiredPushTypes = [.voIP]
    }

    /// Get current push token
    func getVoIPToken() -> String? {
        return pushToken
    }

    /// Upload VoIP token to backend
    private func uploadTokenToBackend(_ token: String) async {
        guard let userId = await SupabaseService.shared.getCurrentUserId() else {
            print("No user ID available")
            return
        }

        do {
            try await SupabaseService.shared.updateVoIPToken(userId: userId, token: token)
            print("VoIP token uploaded successfully")
        } catch {
            print("Failed to upload VoIP token: \(error)")
        }
    }
}

// MARK: - PKPushRegistryDelegate
extension VoIPPushService: PKPushRegistryDelegate {
    /// Called when VoIP push token is updated
    func pushRegistry(_ registry: PKPushRegistry, didUpdate pushCredentials: PKPushCredentials, for type: PKPushType) {
        guard type == .voIP else { return }

        let tokenParts = pushCredentials.token.map { String(format: "%02.2hhx", $0) }
        let token = tokenParts.joined()

        print("VoIP Push Token: \(token)")
        self.pushToken = token

        // Upload token to backend
        Task {
            await uploadTokenToBackend(token)
        }
    }

    /// Called when VoIP push notification is received
    func pushRegistry(_ registry: PKPushRegistry, didReceiveIncomingPushWith payload: PKPushPayload, for type: PKPushType) async {
        guard type == .voIP else { return }

        print("Received VoIP push: \(payload.dictionaryPayload)")

        // Extract call metadata from payload
        guard let callUUID = payload.dictionaryPayload["callUUID"] as? String,
              let livekitRoomName = payload.dictionaryPayload["livekitRoomName"] as? String,
              let livekitToken = payload.dictionaryPayload["livekitToken"] as? String,
              let callType = payload.dictionaryPayload["callType"] as? String,
              let mood = payload.dictionaryPayload["mood"] as? String else {
            print("Invalid push payload")
            return
        }

        // Create call metadata
        let callMetadata = IncomingCallMetadata(
            callUUID: UUID(uuidString: callUUID) ?? UUID(),
            livekitRoomName: livekitRoomName,
            livekitToken: livekitToken,
            callType: callType,
            mood: mood
        )

        // Report incoming call to CallKit
        await callManager.reportIncomingCall(metadata: callMetadata)
    }

    /// Called when push credentials are invalidated
    func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
        print("VoIP push token invalidated")
        self.pushToken = nil
    }
}

/// Metadata for incoming call
struct IncomingCallMetadata {
    let callUUID: UUID
    let livekitRoomName: String
    let livekitToken: String
    let callType: String
    let mood: String
}
