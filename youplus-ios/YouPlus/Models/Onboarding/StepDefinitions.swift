import Foundation

/// Defines all 60 onboarding steps
class OnboardingStepDefinitions {
    static let allSteps: [OnboardingStep] = [
        // PHASE 1: WARNING/INITIATION (Steps 1-8)
        OnboardingStep(
            id: 1,
            phase: .warning,
            type: .explanation,
            title: "Welcome to You+",
            subtitle: "This isn't like other apps",
            prompt: "You+ is your AI accountability partner. We don't send motivational quotes. We call you. Every day. And we hold you accountable. Are you ready?",
            placeholder: nil,
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: nil
        ),

        OnboardingStep(
            id: 2,
            phase: .warning,
            type: .textInput,
            title: "What's your name?",
            subtitle: "Let's start simple",
            prompt: "What should I call you?",
            placeholder: "Your name",
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: [
                OnboardingStep.ValidationRule(type: .minLength, value: "2", errorMessage: "Name must be at least 2 characters")
            ]
        ),

        OnboardingStep(
            id: 3,
            phase: .warning,
            type: .textInput,
            title: "What do you want to achieve?",
            subtitle: "Be specific",
            prompt: "Tell me exactly what goal you're working towards. Don't be vague.",
            placeholder: "e.g., Build my startup, Get in shape, Write my book",
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: [
                OnboardingStep.ValidationRule(type: .minLength, value: "10", errorMessage: "Be more specific")
            ]
        ),

        OnboardingStep(
            id: 4,
            phase: .warning,
            type: .textInput,
            title: "Why does this matter?",
            subtitle: "The real reason",
            prompt: "Why do you actually care about this? What happens if you succeed? What happens if you fail?",
            placeholder: "Go deep...",
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: [
                OnboardingStep.ValidationRule(type: .minLength, value: "20", errorMessage: "Go deeper. Why does this really matter?")
            ]
        ),

        OnboardingStep(
            id: 5,
            phase: .warning,
            type: .dualSlider,
            title: "How committed are you?",
            subtitle: "Be honest",
            prompt: "Rate your commitment level (1-10)",
            placeholder: nil,
            options: nil,
            minValue: 1,
            maxValue: 10,
            isRequired: true,
            validationRules: nil
        ),

        // PHASE 2: EXCUSE DISCOVERY (Steps 9-20)
        OnboardingStep(
            id: 9,
            phase: .excuseDiscovery,
            type: .textInput,
            title: "What's your favorite excuse?",
            subtitle: "Everyone has one",
            prompt: "When you don't follow through, what do you tell yourself?",
            placeholder: "e.g., I'm too tired, I don't have time, I'll do it tomorrow",
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: nil
        ),

        OnboardingStep(
            id: 10,
            phase: .excuseDiscovery,
            type: .multipleChoice,
            title: "What usually stops you?",
            subtitle: "Select all that apply",
            prompt: "Which of these have held you back in the past?",
            placeholder: nil,
            options: [
                "Lack of time",
                "Lack of energy",
                "Fear of failure",
                "Perfectionism",
                "Distractions",
                "Lack of support",
                "Self-doubt",
                "Other priorities"
            ],
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: nil
        ),

        // PHASE 3: PATTERN ANALYSIS (Steps 21-32)
        OnboardingStep(
            id: 21,
            phase: .patternAnalysis,
            type: .textInput,
            title: "Have you tried before?",
            subtitle: "What happened?",
            prompt: "Have you attempted this goal before? What stopped you?",
            placeholder: "Share your history...",
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: nil
        ),

        // PHASE 4: IDENTITY REBUILD (Steps 33-45)
        OnboardingStep(
            id: 33,
            phase: .identityRebuild,
            type: .textInput,
            title: "Who are you becoming?",
            subtitle: "Your new identity",
            prompt: "If you succeed at this goal, who do you become? Give yourself a new identity.",
            placeholder: "e.g., A Founder, An Athlete, An Author",
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: [
                OnboardingStep.ValidationRule(type: .minLength, value: "3", errorMessage: "Define your new identity")
            ]
        ),

        // PHASE 5: COMMITMENT SYSTEM (Steps 46-55)
        OnboardingStep(
            id: 46,
            phase: .commitmentSystem,
            type: .textInput,
            title: "Your daily commitment",
            subtitle: "What you'll do every day",
            prompt: "What's the ONE thing you'll do every single day to move towards your goal?",
            placeholder: "e.g., Write 500 words, Exercise for 30 min, Work on business for 1 hour",
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: [
                OnboardingStep.ValidationRule(type: .minLength, value: "10", errorMessage: "Be specific")
            ]
        ),

        OnboardingStep(
            id: 47,
            phase: .commitmentSystem,
            type: .timePicker,
            title: "When should I call you?",
            subtitle: "Your accountability window",
            prompt: "Choose the time window when you want to receive your daily accountability call.",
            placeholder: nil,
            options: nil,
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: nil
        ),

        OnboardingStep(
            id: 48,
            phase: .commitmentSystem,
            type: .voiceRecording,
            title: "Record your commitment",
            subtitle: "Voice recording 1 of 3",
            prompt: "In your own voice, say: 'I commit to [your daily commitment].' We'll use this to create your AI accountability partner.",
            placeholder: nil,
            options: nil,
            minValue: 30,
            maxValue: 120,
            isRequired: true,
            validationRules: nil
        ),

        // PHASE 6: FINAL OATH (Steps 56-60)
        OnboardingStep(
            id: 56,
            phase: .finalOath,
            type: .voiceRecording,
            title: "Your accountability oath",
            subtitle: "Voice recording 2 of 3",
            prompt: "Record yourself saying: 'I give You+ permission to hold me accountable. I will answer the calls. I will be honest about my progress. I will not make excuses.'",
            placeholder: nil,
            options: nil,
            minValue: 30,
            maxValue: 120,
            isRequired: true,
            validationRules: nil
        ),

        OnboardingStep(
            id: 57,
            phase: .finalOath,
            type: .voiceRecording,
            title: "Why you can't quit",
            subtitle: "Voice recording 3 of 3",
            prompt: "Record yourself explaining what happens if you give up on this goal. Make it real. Make it personal.",
            placeholder: nil,
            options: nil,
            minValue: 30,
            maxValue: 120,
            isRequired: true,
            validationRules: nil
        ),

        OnboardingStep(
            id: 60,
            phase: .finalOath,
            type: .commitment,
            title: "Ready?",
            subtitle: "There's no going back",
            prompt: "Your AI accountability partner is ready. Starting tomorrow, you'll receive daily calls. Are you ready to be held accountable?",
            placeholder: nil,
            options: ["Yes, I'm ready", "I need to think about it"],
            minValue: nil,
            maxValue: nil,
            isRequired: true,
            validationRules: nil
        )
    ]

    /// Get step by ID
    static func step(withId id: Int) -> OnboardingStep? {
        return allSteps.first { $0.id == id }
    }

    /// Get steps for a specific phase
    static func steps(forPhase phase: OnboardingPhase) -> [OnboardingStep] {
        return allSteps.filter { $0.phase == phase }
    }

    /// Get total number of steps
    static var totalSteps: Int {
        return allSteps.count
    }
}

// Note: This is a simplified version with key representative steps.
// In production, you would have all 60 steps fully defined.
// The steps above show the structure and key moments of the onboarding flow.
