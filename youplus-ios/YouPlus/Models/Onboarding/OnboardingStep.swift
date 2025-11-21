import Foundation

/// Type of onboarding step
enum OnboardingStepType {
    case textInput
    case voiceRecording
    case multipleChoice
    case dualSlider
    case explanation
    case timePicker
    case commitment
}

/// Phase of onboarding journey
enum OnboardingPhase: String, CaseIterable {
    case warning = "Warning/Initiation"
    case excuseDiscovery = "Excuse Discovery"
    case patternAnalysis = "Pattern Analysis"
    case identityRebuild = "Identity Rebuild"
    case commitmentSystem = "Commitment System"
    case finalOath = "Final Oath"
}

/// Individual onboarding step
struct OnboardingStep: Identifiable, Codable {
    let id: Int
    let phase: OnboardingPhase
    let type: OnboardingStepType
    let title: String
    let subtitle: String?
    let prompt: String
    let placeholder: String?
    let options: [String]?
    let minValue: Double?
    let maxValue: Double?
    let isRequired: Bool
    let validationRules: [ValidationRule]?

    /// Validation rule for step input
    struct ValidationRule: Codable {
        let type: ValidationType
        let value: String?
        let errorMessage: String

        enum ValidationType: String, Codable {
            case minLength
            case maxLength
            case pattern
            case custom
        }
    }
}

/// User's response to onboarding step
struct OnboardingResponse: Codable {
    let stepId: Int
    let responseType: String
    var textValue: String?
    var numberValue: Double?
    var arrayValue: [String]?
    var audioURL: String?
    var timestamp: Date

    init(stepId: Int, responseType: String) {
        self.stepId = stepId
        self.responseType = responseType
        self.timestamp = Date()
    }
}

/// Complete onboarding data
struct OnboardingData: Codable {
    var userId: String?
    var responses: [Int: OnboardingResponse] = [:]
    var voiceRecordings: [String] = []
    var startedAt: Date
    var completedAt: Date?
    var currentStep: Int = 0

    // Computed properties for key data
    var identityName: String? {
        responses.first(where: { $0.value.responseType == "identity_name" })?.value.textValue
    }

    var dailyCommitment: String? {
        responses.first(where: { $0.value.responseType == "daily_commitment" })?.value.textValue
    }

    var favoriteExcuse: String? {
        responses.first(where: { $0.value.responseType == "favorite_excuse" })?.value.textValue
    }

    var goal: String? {
        responses.first(where: { $0.value.responseType == "goal" })?.value.textValue
    }

    var whyItMatters: String? {
        responses.first(where: { $0.value.responseType == "why_matters" })?.value.textValue
    }

    init() {
        self.startedAt = Date()
    }
}

// MARK: - Codable Conformance for Enums
extension OnboardingStepType: Codable {
    enum CodingKeys: String, CodingKey {
        case rawValue
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        let rawValue = try container.decode(String.self)

        switch rawValue {
        case "textInput": self = .textInput
        case "voiceRecording": self = .voiceRecording
        case "multipleChoice": self = .multipleChoice
        case "dualSlider": self = .dualSlider
        case "explanation": self = .explanation
        case "timePicker": self = .timePicker
        case "commitment": self = .commitment
        default: self = .textInput
        }
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .textInput: try container.encode("textInput")
        case .voiceRecording: try container.encode("voiceRecording")
        case .multipleChoice: try container.encode("multipleChoice")
        case .dualSlider: try container.encode("dualSlider")
        case .explanation: try container.encode("explanation")
        case .timePicker: try container.encode("timePicker")
        case .commitment: try container.encode("commitment")
        }
    }
}

extension OnboardingPhase: Codable {}
