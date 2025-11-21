import Foundation
import CallKit
import AVFoundation

/// Manages CallKit integration for native call UI
class CallManager: NSObject {
    static let shared = CallManager()

    private let callController = CXCallController()
    private let provider: CXProvider

    private var activeCall: IncomingCallMetadata?
    private var audioSession: AVAudioSession?

    override private init() {
        // Configure CallKit provider
        let configuration = CXProviderConfiguration()
        configuration.supportsVideo = false
        configuration.maximumCallsPerCallGroup = 1
        configuration.supportedHandleTypes = [.generic]
        configuration.iconTemplateImageData = nil // Set your app icon

        // Configure audio session
        configuration.ringtoneSound = "ringtone.caf"

        provider = CXProvider(configuration: configuration)

        super.init()

        provider.setDelegate(self, queue: nil)
    }

    /// Report incoming call to CallKit
    func reportIncomingCall(metadata: IncomingCallMetadata) async {
        let update = CXCallUpdate()
        update.remoteHandle = CXHandle(type: .generic, value: "You+ Accountability")
        update.localizedCallerName = "Your Accountability Call"
        update.supportsHolding = false
        update.supportsGrouping = false
        update.supportsUngrouping = false
        update.supportsDTMF = false

        // Store metadata
        self.activeCall = metadata

        // Report to CallKit
        provider.reportNewIncomingCall(with: metadata.callUUID, update: update) { error in
            if let error = error {
                print("Error reporting call: \(error)")
            } else {
                print("Call reported successfully")
            }
        }
    }

    /// End active call
    func endCall(uuid: UUID, reason: CXCallEndedReason) {
        provider.reportCall(with: uuid, endedAt: Date(), reason: reason)
        activeCall = nil
    }

    /// Start call audio session
    private func startAudioSession() {
        audioSession = AVAudioSession.sharedInstance()

        do {
            try audioSession?.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetooth, .allowBluetoothA2DP])
            try audioSession?.setActive(true)
            print("Audio session started")
        } catch {
            print("Failed to start audio session: \(error)")
        }
    }

    /// Stop call audio session
    private func stopAudioSession() {
        do {
            try audioSession?.setActive(false)
            print("Audio session stopped")
        } catch {
            print("Failed to stop audio session: \(error)")
        }
    }
}

// MARK: - CXProviderDelegate
extension CallManager: CXProviderDelegate {
    /// Required: Called when provider is reset
    func providerDidReset(_ provider: CXProvider) {
        print("Provider reset")
        activeCall = nil
    }

    /// Called when user answers the call
    func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
        guard let callMetadata = activeCall else {
            action.fail()
            return
        }

        print("User answered call: \(callMetadata.callUUID)")

        // Start audio session
        startAudioSession()

        // Connect to LiveKit room
        Task {
            await LiveKitService.shared.joinRoom(
                roomName: callMetadata.livekitRoomName,
                token: callMetadata.livekitToken,
                callUUID: callMetadata.callUUID
            )

            action.fulfill()
        }
    }

    /// Called when call starts connecting
    func provider(_ provider: CXProvider, perform action: CXStartCallAction) {
        print("Starting call")
        startAudioSession()
        action.fulfill()
    }

    /// Called when user ends the call
    func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
        print("User ended call")

        // Disconnect from LiveKit
        Task {
            await LiveKitService.shared.disconnect()
        }

        // Stop audio session
        stopAudioSession()

        activeCall = nil
        action.fulfill()
    }

    /// Called when audio session is activated
    func provider(_ provider: CXProvider, didActivate audioSession: AVAudioSession) {
        print("Audio session activated")
        // LiveKit will use this audio session
    }

    /// Called when audio session is deactivated
    func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) {
        print("Audio session deactivated")
    }
}
