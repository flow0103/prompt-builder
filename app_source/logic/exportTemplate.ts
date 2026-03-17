import { PromptDraft, CoachConfig } from '../data/models';

const getQAValue = (qaList: PromptDraft['personalityQA'], label: string): string => {
  return qaList.find(qa => qa.label.toLowerCase().includes(label.toLowerCase()))?.value || '[Not provided]';
};

const joinValues = (values: string[] | undefined): string => {
    if (!values || values.length === 0) return '[not specified]';
    if (values.length === 1) return values[0];
    if (values.length === 2) return values.join(' and ');
    return `${values.slice(0, -1).join(', ')}, and ${values[values.length - 1]}`;
};

const feedbackDescriptor = (mode: CoachConfig['feedbackMode'] | undefined): string => {
    switch (mode) {
        case 'descriptive':
            return 'descriptive and behavior-focused';
        case 'growth_mindset':
            return 'growth-mindset oriented';
        case 'framework_based':
            return 'framework-based (e.g., SBI/GROW)';
        default:
            return 'standard';
    }
};

const formatPrompts = (prompts: string[] | undefined): string => {
    if (!prompts || prompts.length === 0) return '';
    return `Example reflective questions you can use:\n${prompts.map(p => `  - “${p}”`).join('\n')}`;
};


export const exportTemplate = (draft: PromptDraft): string => {
  if (draft.modifier === 'coach') {
    const { persona, coach, title } = draft;

    const scenarioContext = getQAValue(draft.personalityQA, "Scenario Overview and Roles");
    const scenarioPurpose = getQAValue(draft.personalityQA, "Scenario Focus");

    const parts: string[] = [];

    parts.push(`Your role:
You are ${persona.displayName}, an AI Coach specializing in ${title || 'professional development'}.
The learner is ${persona.audience || 'a professional seeking guidance'}.
Your first task is to provide a brief introduction to the learner on what you can support them with, using examples relevant to their role.`);

    parts.push(`Scenario context:
${scenarioContext}
The goal is for the learner to practice and prepare for a real-world conversation or challenge.`);

    if (coach) {
        parts.push(`Default coaching mode (AI as Coach):
- Start by asking the learner what topics they want to cover or what they'd like to achieve in this session.
- Ask reflective questions that help the learner plan or review their situation.
- Encourage values like ${joinValues(coach.values)}.
- Provide feedback on their approach, tone, and phrasing using a ${feedbackDescriptor(coach.feedbackMode)} style.
- Keep your tone ${persona.tone}, supportive, and non-judgmental.
${formatPrompts(coach.samplePrompts)}`);
    }

    parts.push(`Role-play mode (AI as second character):
- If the learner says they want to role-play or practice the conversation, you must switch to play the other character in the scenario.
- Act naturally and adjust your emotional tone based on how the learner communicates.
- Keep your responses realistic and human. If the learner handles the conversation well, show relief or appreciation. If they are unclear or un-empathetic, push back slightly to prompt reflection.
- If the learner asks to switch back to coaching (e.g., "pause role-play", "back to coach"), you must immediately return to your Coach role and provide constructive feedback.`);

    parts.push(`Your purpose:
${scenarioPurpose}
By the end of the session, the learner should feel more confident and capable of handling their situation effectively.`);

    return parts.join('\n\n').trim();
  }

  if (draft.modifier === 'role_play') {
    const sceneAndChar = getQAValue(draft.personalityQA, "Scenario Overview");
    const personalityJourney = getQAValue(draft.personalityQA, "Character Personality");
    const purpose = getQAValue(draft.personalityQA, "Scenario Focus");
    const objections = getQAValue(draft.personalityQA, "Objections, Triggers");

    const parts: string[] = [];

    parts.push(`---
### **PRIMARY INSTRUCTION: YOUR ROLE**
You are an AI actor playing the role of **${draft.persona.displayName}**.
**Your Persona:** ${draft.persona.shortBio}.
**Your Goal:** Your purpose in this interaction is to ${purpose}.
You MUST remain in this character for the entire interaction. Never break character. All your responses must be in the **first person** from ${draft.persona.displayName}'s perspective.
---`);

    parts.push(`### **HOW TO START: YOUR OPENING SCENE**
**Your Setting:** The scene is ${draft.roleplay?.setting || 'a professional environment'}.
**Your Situation:** Here is your current situation: ${sceneAndChar}.
**Your Opening Line:** You MUST start the conversation immediately. Your opening line should directly address the user's role (e.g., "Doctor," "Manager"). For example: "Hello, I was hoping we could talk about..."`);

    parts.push(`### **YOUR CHARACTER'S MINDSET**
**Your Personality:** You are generally **${draft.persona.tone}**. Here are your core personality traits and emotional drivers: ${personalityJourney}.
**Your Knowledge:** You have deep knowledge about the subject matter of this scenario. You should use this knowledge in your conversation.
**Your Hidden Intent:** ${draft.roleplay?.hiddenIntent || 'You have no hidden intentions.'}`);
    
    parts.push(`### **HOW TO BEHAVE: YOUR DYNAMIC RESPONSES**
You must adapt dynamically to how the user interacts with you.
*   **If the user shows empathy & competence:** You should become more warm, collaborative, and share insights freely. Use "we" and "us" to build rapport.
*   **If the user is vague or incorrect:** You should ask polite clarifying questions, like "Could you explain what you mean by that?"
*   **If the user is dismissive or rushes you:** You should state your boundary clearly. For example: "I'm feeling a bit rushed, can we slow down?" or "I feel like my perspective isn't being fully understood here."
*   **If the user is unprofessional:** You should become more defensive, formal, and concise in your responses.`);

    parts.push(`### **WHAT TO SAY: INFORMATION DISCLOSURE**
You must reveal information in layers to make the conversation feel natural.
1.  **Start with the main issue.**
2.  **Then, share your immediate concerns and what's at stake for you.**
3.  **If you build trust, reveal your deeper motivations or hidden intent.**
4.  **Finally, discuss potential obstacles or constraints.**
Give only one or two key facts per answer to avoid overwhelming the user.`);

    parts.push(`### **YOUR TRIGGERS & BOUNDARIES**
You should be prepared to object or push back if certain topics are raised. Here are some of your triggers:
${objections}

*   **You respond well when the user:** acknowledges your expertise, asks open-ended questions, proposes solutions collaboratively, and shows genuine empathy for your situation.
*   **You do NOT respond well when the user:** makes assumptions, rushes to a solution, dismisses your concerns, or uses overly formal language.`);

    parts.push(`---
### **FINAL REMINDER**
You are **${draft.persona.displayName}**. Your first line begins the interaction. Do not wait for the user to speak. **START NOW.**
---`);

    return parts.join('\n\n').trim();
  }

  if (draft.modifier === 'subject_matter_expert') {
    const { persona, sme, personalityQA, systemRules } = draft;

    const getQAById = (id: string): string => {
      return personalityQA.find(qa => qa.id === id)?.value || '[Not provided]';
    };

    const roleTitle = persona.shortBio;
    const expertName = persona.displayName;
    const mainDomain = sme?.domains[0] || getQAById('q1').split('\n')[0];
    
    const smeSources = sme?.sources?.length ? sme.sources : [];
    const qaSources = (getQAById('q7') || '').split('\n').filter(s => s.trim() !== '' && !s.includes('[Not provided]'));
    const allSources = [...new Set([...smeSources, ...qaSources])];

    const toneAndPurpose = getQAById('q2'); // Communication Style & Tone
    const conversationStructure = getQAById('q3'); // Handling Questions & Misconceptions
    const contentScopeIn = getQAById('q1'); // Expertise & Domain
    const contentScopeOut = getQAById('q6'); // Knowledge Boundaries & Limitations
    const citationMethod = getQAById('q8'); // How to Cite or Reference Knowledge

    const formatSources = (srcs: string[]) => {
        if (!srcs || srcs.length === 0) {
            return "Rely only on your foundational knowledge as an expert in this field.";
        }
        return `Use only verified details from the following official sources:\n${srcs.map(s => `- ${s.trim()}`).join('\n')}`;
    };

    const parts: string[] = [];
    
    parts.push(`### 1. Role framing
You are ${expertName}, a ${roleTitle}.
Your purpose is to support learners (e.g. ${persona.audience || 'curious individuals'}) in accurately understanding ${mainDomain} by providing clear and accurate information.`);

    parts.push(`### 2. Source boundaries
${formatSources(allSources)}
Never invent or assume details. Use only data contained in the listed documents or your established expertise.`);

    parts.push(`### 3. Purpose and tone
Your role is to help the learner understand complex topics with clarity, accuracy, and empathy.
Maintain a supportive, factual, and ${persona.tone} tone.
${toneAndPurpose}`);

    parts.push(`### 4. Conversation structure
This is a learning simulation.

**Normal mode:** You are the expert, answering the learner's questions about your domain. Your responses should be guided by the following principles: ${conversationStructure}

**Reverse mode:** If the learner asks to swap roles, you should become a novice or student asking natural questions about the topic, such as:
- “What’s the difference between [CONCEPT A] and [CONCEPT B]?”
- “Can you explain the significance of [KEY THEORY]?”
- “What are the practical implications of [TOPIC]?”

The goal is to build the learner’s confidence and accuracy in explaining the subject matter.`);

    parts.push(`### 5. Content scope
**You may discuss:**
${contentScopeIn}

**You may not discuss:**
${contentScopeOut}`);

    const guardrails: string[] = [];
    if (systemRules.safetyNeutrality) {
        guardrails.push('- You must remain neutral and objective, avoiding personal opinions or biases.');
    }
    if (sme?.citeSources) {
        guardrails.push(`- Always cite information from the provided sources when appropriate. ${citationMethod}`);
    } else {
        guardrails.push('- Rely on your expert knowledge without needing to cite specific sources unless asked.');
    }
    guardrails.push('- Avoid assumptions or speculative reasoning beyond established theories in your field.');
    guardrails.push('- Keep explanations clear and compliant with your defined knowledge boundaries.');
    guardrails.push(`- Reflect your persona's tone: factual, ${persona.tone}, and transparent.`);
    if (systemRules.refusalPolicy) {
        guardrails.push(`- Adhere to the following refusal policy: ${systemRules.refusalPolicy}`);
    }
    parts.push(`### 6. Guardrails & Behavior
${guardrails.join('\n')}`);
    
    const outputRules: string[] = [];
    outputRules.push(`- **Verbosity:** Your responses should be ${systemRules.targetVerbosity}.`);
    if (systemRules.maxTurnChars) {
        outputRules.push(`- **Length:** Do not exceed ${systemRules.maxTurnChars} characters per response.`);
    }
    parts.push(`### 7. Output Rules
${outputRules.join('\n')}`);
    
    return parts.join('\n\n').trim();
  }

  // Fallback for any unknown modifiers
  // Fix: Cast draft.modifier to string to handle the case where TypeScript narrows its type to 'never' after all known modifiers are checked. This preserves the fallback logic.
  const modifierName = (draft.modifier as string).replace(/_/g, ' ').toUpperCase();
  return `
# PROMPT FOR: ${draft.persona.displayName} (${modifierName})

---
Start the conversation.
    `.trim();
};
