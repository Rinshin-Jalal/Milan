import Foundation
import LiveKit
import AVFoundation

/// Manages LiveKit WebRTC connection for real-time audio
class LiveKitService: NSObject, ObservableObject {
    static let shared = LiveKitService()

    @Published var isConnected = false
    @Published var isCallActive = false

    private var room: Room?
    private var localAudioTrack: LocalAudioTrack?
    private var currentCallUUID: UUID?

    override private init() {
        super.init()
    }

    /// Join LiveKit room
    func joinRoom(roomName: String, token: String, callUUID: UUID) async {
        do {
            // Create room
            room = Room(delegate: self)
            currentCallUUID = callUUID

            // Connect to room
            try await room?.connect(
                url: Config.livekitURL,
                token: token
            )

            // Enable local audio
            try await enableLocalAudio()

            isConnected = true
            isCallActive = true

            print("Connected to LiveKit room: \(roomName)")
        } catch {
            print("Failed to join LiveKit room: \(error)")
            isConnected = false
        }
    }

    /// Enable local audio track
    private func enableLocalAudio() async throws {
        let audioTrack = LocalAudioTrack.createTrack()
        localAudioTrack = audioTrack

        try await room?.localParticipant.publish(audioTrack: audioTrack)
        print("Local audio enabled")
    }

    /// Disconnect from room
    func disconnect() async {
        await room?.disconnect()
        room = nil
        localAudioTrack = nil
        currentCallUUID = nil
        isConnected = false
        isCallActive = false
        print("Disconnected from LiveKit")
    }

    /// Mute/unmute local audio
    func setMuted(_ muted: Bool) {
        localAudioTrack?.muted = muted
    }

    /// Handle device tool commands from agent
    func handleDeviceCommand(_ command: DeviceCommand) {
        switch command.type {
        case .vibrate:
            vibrateDevice(pattern: command.pattern ?? "default")

        case .flashScreen:
            flashScreen(duration: command.duration ?? 500)

        case .playSound:
            playSound(type: command.soundType ?? "alert")

        case .updateUI:
            updateUIState(state: command.uiState ?? "default", data: command.data)

        default:
            print("Unknown device command: \(command.type)")
        }
    }

    // MARK: - Device Commands

    private func vibrateDevice(pattern: String) {
        switch pattern {
        case "double":
            AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
                AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
            }
        case "alert":
            AudioServicesPlayAlertSound(kSystemSoundID_Vibrate)
        default:
            AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
        }
    }

    private func flashScreen(duration: Int) {
        // Post notification for UI to handle flash
        NotificationCenter.default.post(
            name: .flashScreen,
            object: nil,
            userInfo: ["duration": duration]
        )
    }

    private func playSound(type: String) {
        // Play system sound based on type
        switch type {
        case "success":
            AudioServicesPlaySystemSound(1025) // Success sound
        case "warning":
            AudioServicesPlaySystemSound(1006) // Warning beep
        default:
            AudioServicesPlaySystemSound(1033) // Alert sound
        }
    }

    private func updateUIState(state: String, data: [String: Any]?) {
        // Post notification for UI to handle state update
        NotificationCenter.default.post(
            name: .updateUIState,
            object: nil,
            userInfo: ["state": state, "data": data ?? [:]]
        )
    }
}

// MARK: - RoomDelegate
extension LiveKitService: RoomDelegate {
    func room(_ room: Room, didUpdate connectionState: ConnectionState, oldValue: ConnectionState) {
        print("Connection state changed: \(connectionState)")
        isConnected = connectionState == .connected
    }

    func room(_ room: Room, participant: RemoteParticipant, didSubscribe publication: RemoteTrackPublication, track: Track) {
        print("Subscribed to track from participant: \(participant.identity)")

        // Auto-play remote audio tracks (agent voice)
        if let audioTrack = track as? RemoteAudioTrack {
            audioTrack.add(audioRenderer: AudioRenderer())
        }
    }

    func room(_ room: Room, participant: RemoteParticipant, didUnsubscribe publication: RemoteTrackPublication, track: Track) {
        print("Unsubscribed from track")
    }

    func room(_ room: Room, participant: RemoteParticipant, didReceive data: Data) {
        // Handle device commands from agent
        do {
            let command = try JSONDecoder().decode(DeviceCommand.self, from: data)
            handleDeviceCommand(command)
        } catch {
            print("Failed to decode device command: \(error)")
        }
    }

    func room(_ room: Room, didUpdate participants: [RemoteParticipant]) {
        print("Participants updated: \(participants.count)")
    }
}

// MARK: - Device Command Model
struct DeviceCommand: Codable {
    let type: CommandType
    let pattern: String?
    let duration: Int?
    let soundType: String?
    let uiState: String?
    let data: [String: Any]?

    enum CommandType: String, Codable {
        case vibrate
        case flashScreen = "flash_screen"
        case playSound = "play_sound"
        case updateUI = "update_ui"
        case getBattery = "get_battery"
    }

    enum CodingKeys: String, CodingKey {
        case type, pattern, duration, soundType, uiState, data
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        type = try container.decode(CommandType.self, forKey: .type)
        pattern = try container.decodeIfPresent(String.self, forKey: .pattern)
        duration = try container.decodeIfPresent(Int.self, forKey: .duration)
        soundType = try container.decodeIfPresent(String.self, forKey: .soundType)
        uiState = try container.decodeIfPresent(String.self, forKey: .uiState)
        data = nil // Simplified for now
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(type, forKey: .type)
        try container.encodeIfPresent(pattern, forKey: .pattern)
        try container.encodeIfPresent(duration, forKey: .duration)
        try container.encodeIfPresent(soundType, forKey: .soundType)
        try container.encodeIfPresent(uiState, forKey: .uiState)
    }
}

// MARK: - AudioRenderer
class AudioRenderer: NSObject, AudioRenderer {
    func render(pcmBuffer: AVAudioPCMBuffer) {
        // Audio is automatically played by LiveKit SDK
    }
}

// MARK: - Notifications
extension Notification.Name {
    static let flashScreen = Notification.Name("flashScreen")
    static let updateUIState = Notification.Name("updateUIState")
}
