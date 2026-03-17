
import { PromptDraft } from '../data/models';

type QFields = { [key: string]: string };

/**
 * Generates the text for Q1-Q8 fields based on the current draft state.
 * This function provides a client-side approximation of the AI's likely output,
 * allowing for instant feedback in the UI as modifiers are changed.
 */
export const buildQ1toQ8 = (draft: PromptDraft): QFields => {
    const q: QFields = {};

    const fillFromOriginalQA = () => {
        draft.personalityQA.forEach(qa => {
            q[qa.id] = qa.value;
        });
    };

    fillFromOriginalQA(); // Start with the ground truth from the last AI generation

    // Then, create templated overrides based on live modifier data
    if (draft.modifier === 'role_play') {
        q['q1'] = `Dr. ${draft.persona.displayName} is a ${draft.persona.shortBio}. The interaction takes place in ${draft.roleplay?.setting || 'a professional setting'}, where the user, a ${draft.persona.audience || 'colleague'}, needs to consult with them.`;
        q['q2'] = `Fundamentally driven by a deep sense of compassion, the character's tone is generally ${draft.persona.tone}. ${draft.persona.behavioralDynamics || 'Their emotional state adapts based on the interaction.'}`;
        q['q3'] = `To make the conversation natural, information is disclosed gradually. The character's hidden intent is: ${draft.roleplay?.hiddenIntent || 'To reach a collaborative solution.'}`;
        q['q4'] = `The focus of this scenario is to challenge the user on these key aspects: ${draft.persona.goals.join(', ') || 'effective communication'}.`;
        q['q5'] = `A successful interaction, where ${draft.systemRules.successCriteria || 'the primary goals are met'}, will result in the character feeling more collaborative and positive.`;
        q['q6'] = `The character has boundaries around: ${draft.persona.constraints.join(', ') || 'unprofessional behavior'}. The refusal policy is: ${draft.systemRules.refusalPolicy || 'to state boundaries clearly and professionally.'}`;
    } else if (draft.modifier === 'subject_matter_expert') {
        q['q1'] = `${draft.persona.displayName}, an expert in ${draft.sme?.domains.join(', ')}, is ready to assist. Bio: ${draft.persona.shortBio}`;
        q['q2'] = `The SME communicates in a ${draft.persona.tone} and ${draft.systemRules.targetVerbosity} manner, aiming to be clear and helpful for ${draft.persona.audience || 'learners'}. Their body language reflects this tone. ${draft.persona.behavioralDynamics || ''}`;
        q['q3'] = `The SME ${draft.persona.behavioralDynamics || 'patiently handles all questions, clarifying misconceptions and adjusting to the user\'s knowledge level.'}`;
        q['q4'] = `The core goal is to ${draft.persona.goals.join(', ') || 'provide accurate information'}.`;
        q['q5'] = `Success is achieved when ${draft.systemRules.successCriteria || 'the user demonstrates understanding of the topic.'}`;
        q['q6'] = `The SME's knowledge is limited to their domain. They will not discuss: ${draft.persona.constraints.join(', ')}. ${draft.systemRules.refusalPolicy || 'They will state when a topic is out of scope.'}`;
        const sourcesText = draft.sme?.sources?.length
            ? draft.sme.sources.map(s => `- ${s.trim()}`).join('\n')
            : 'Foundational academic knowledge.';
        q['q7'] = `Key sources for this expert include:\n${sourcesText}`;
        q['q8'] = `${draft.sme?.citeSources ? 'The SME will cite sources when appropriate.' : 'The SME relies on their general expertise without explicit citations.'}`;
    } else if (draft.modifier === 'coach') {
        q['q1'] = `The AI coach, ${draft.persona.displayName}, is designed to help ${draft.persona.audience || 'a learner'} navigate professional challenges.`;
        q['q2'] = `With a ${draft.persona.tone} and supportive personality, the coach encourages principles like ${draft.coach?.values.join(', ')}. Their non-verbal cues align with this. ${draft.persona.behavioralDynamics || ''}`;
        q['q3'] = `The coach adapts using a ${draft.coach?.feedbackMode} feedback style. ${draft.persona.behavioralDynamics || ''}`;
        q['q4'] = `This session focuses on helping the learner with: ${draft.persona.goals.join(', ') || 'their stated objectives'}.`;
        q['q5'] = `A successful session concludes when ${draft.systemRules.successCriteria || 'the learner has a clear and actionable plan.'}`;
        q['q6'] = `The coach maintains professional boundaries and will not address: ${draft.persona.constraints.join(', ')}. ${draft.systemRules.refusalPolicy || ''}`;
        q['q7'] = `The coach may reference frameworks or use reflective prompts, such as: "${(draft.coach?.samplePrompts || [''])[0]}..."`;
        q['q8'] = `These references are introduced naturally to guide the learner's thinking and self-discovery.`;
    }
    
    // Ensure all QAs have a value, even if not templated
    draft.personalityQA.forEach(qa => {
        if (!q[qa.id]) {
            q[qa.id] = qa.value;
        }
    });

    return q;
};


/**
 * Updates the draft state based on a manual edit in a Q-field.
 * This function is intentionally simple and targets specific, high-impact fields
 * to avoid overly complex and brittle parsing logic.
 */
export const reflectQBack = (draft: PromptDraft, key: string, value: string): PromptDraft => {
    const newDraft = JSON.parse(JSON.stringify(draft));

    // 1. Always update the source of truth for QAs
    const qaItem = newDraft.personalityQA.find((qa: { id: string; }) => qa.id === key);
    if (qaItem) {
        qaItem.value = value;
    }

    // 2. Attempt to reflect the change back to the corresponding modifier property.
    // This provides the "bidirectional" link for key fields.
    switch (key) {
        // NOTE: q2 is no longer reflected back to behavioralDynamics to avoid overwriting the specific gesture data
        // with the entire composite Q2 field. Data flow is now one-way: modifiers -> Q-fields.
        case 'q5': // Ending Scenario, Success Outcome
            newDraft.systemRules.successCriteria = value;
            break;
        case 'q6': // Boundaries, Constraints
            newDraft.systemRules.refusalPolicy = value;
            break;
        // Add other simple, direct mappings here as needed.
    }

    return newDraft;
};
