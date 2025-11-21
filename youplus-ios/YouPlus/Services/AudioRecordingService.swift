import Foundation
import AVFoundation

/// Handles voice recording for onboarding
class AudioRecordingService: NSObject, ObservableObject {
    @Published var isRecording = false
    @Published var recordingDuration: TimeInterval = 0
    @Published var audioLevel: Float = 0

    private var audioRecorder: AVAudioRecorder?
    private var audioSession: AVAudioSession?
    private var recordingTimer: Timer?
    private var levelTimer: Timer?

    /// Start recording
    func startRecording() throws -> URL {
        // Setup audio session
        audioSession = AVAudioSession.sharedInstance()
        try audioSession?.setCategory(.record, mode: .default)
        try audioSession?.setActive(true)

        // Create recording URL
        let fileName = "\(UUID().uuidString).m4a"
        let documentsPath = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let audioURL = documentsPath.appendingPathComponent(fileName)

        // Configure recording settings
        let settings: [String: Any] = [
            AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
            AVSampleRateKey: 44100.0,
            AVNumberOfChannelsKey: 1,
            AVEncoderAudioQualityKey: AVAudioQuality.high.rawValue
        ]

        // Create and start recorder
        audioRecorder = try AVAudioRecorder(url: audioURL, settings: settings)
        audioRecorder?.delegate = self
        audioRecorder?.isMeteringEnabled = true

        guard audioRecorder?.record() == true else {
            throw AudioRecordingError.recordingFailed
        }

        isRecording = true
        recordingDuration = 0

        // Start duration timer
        recordingTimer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
            self?.recordingDuration += 0.1
        }

        // Start level monitoring timer
        levelTimer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
            self?.updateAudioLevel()
        }

        return audioURL
    }

    /// Stop recording
    func stopRecording() -> URL? {
        audioRecorder?.stop()

        recordingTimer?.invalidate()
        recordingTimer = nil

        levelTimer?.invalidate()
        levelTimer = nil

        isRecording = false

        // Deactivate audio session
        try? audioSession?.setActive(false)

        return audioRecorder?.url
    }

    /// Update audio level for visualization
    private func updateAudioLevel() {
        audioRecorder?.updateMeters()
        if let recorder = audioRecorder {
            let averagePower = recorder.averagePower(forChannel: 0)
            // Convert dB to normalized level (0.0 to 1.0)
            let normalizedLevel = pow(10, averagePower / 20)
            audioLevel = max(0.0, min(1.0, normalizedLevel))
        }
    }

    /// Get recording duration
    func getDuration() -> TimeInterval {
        return recordingDuration
    }

    /// Delete recording
    func deleteRecording(at url: URL) {
        try? FileManager.default.removeItem(at: url)
    }
}

// MARK: - AVAudioRecorderDelegate
extension AudioRecordingService: AVAudioRecorderDelegate {
    func audioRecorderDidFinishRecording(_ recorder: AVAudioRecorder, successfully flag: Bool) {
        if !flag {
            print("Recording failed")
        }
    }

    func audioRecorderEncodeErrorDidOccur(_ recorder: AVAudioRecorder, error: Error?) {
        if let error = error {
            print("Recording error: \(error)")
        }
    }
}

// MARK: - Errors
enum AudioRecordingError: Error {
    case recordingFailed
    case permissionDenied
}
