

import { GoogleGenAI, GenerateContentResponse, Type } from '@google/genai';
import { PromptDraft } from '../data/models';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  console.warn("API_KEY environment variable not set. Gemini API calls will fail.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY! });

const parseJsonResponse = (text: string): any => {
    try {
        const cleanedText = text.replace(/^```json\s*|```\s*$/g, '');
        return JSON.parse(cleanedText);
    } catch (error) {
        console.error("Failed to parse JSON response:", error);
        console.error("Original text:", text);
        return null;
    }
};

export const summarizeContent = async (content: string): Promise<string> => {
  if (!API_KEY) {
    throw new Error("API Key is not configured.");
  }

  const prompt = `
    Please act as a research assistant. Your task is to analyze the provided content and generate a concise summary of its key points. This summary will be used to brief a subject matter expert.

    - If the content appears to be a URL, assume you can fetch the main text from that page.
    - If the content is plain text, use it directly.
    - Identify the core concepts, critical facts, and main arguments.
    - Distill this information into a dense, scannable summary. Bullet points are preferred.
    - The summary should be factual, objective, and easy to digest.

    Content to summarize:
    ---
    ${content}
    ---

    Generate the summary now.
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text.trim();

  } catch (error) {
    console.error("Error calling Gemini API for summarization:", error);
    throw new Error("Failed to summarize content from AI.");
  }
};


export const generateInitialPrompt = async (draft: Partial<PromptDraft>): Promise<{ exportText: string, personalityQA: PromptDraft['personalityQA'], learnerInstructions: string }> => {
  if (!API_KEY) {
    throw new Error("API Key is not configured.");
  }
  
  const { persona: userPersona, personalityQA: userQA, modifier, sme, systemRules } = draft;
  
  let prompt: string;
  let additionalConfig = '';
  if (systemRules?.successCriteria) {
    additionalConfig += `\n- Success Criteria: ${systemRules.successCriteria}`;
  }

  if (modifier === 'coach') {
    prompt = `
      Based on the following initial details for an AI Coach, expand it into a full coaching scenario. The entire output, including all question answers and the learner summary, MUST be in ${userPersona?.language || 'English'}.
      
      Initial Coach Persona:
      - Name: ${userPersona?.displayName}
      - Bio: ${userPersona?.shortBio}
      - Tone: ${userPersona?.tone}
      - Language: ${userPersona?.language || 'English'}
      - Behavioral Dynamics: ${userPersona?.behavioralDynamics || 'Standard coaching adaptation.'}
      
      Initial Scenario Details:
      - Coach's Area of Expertise: ${userQA?.[0].value}
      - Learner's Role & Goal: ${userQA?.[1].value}
      - Coaching Scenario Context: ${userQA?.[2].value}
      
      Additional Configuration: ${additionalConfig}

      Your task is two-fold:
      1. Populate the values for the following 8 questions. The answers should be detailed, cohesive, and written as instructions for the AI coach. The focus should be on how the coach should guide the learner through their problem. Your answer for Q3 should be guided by the Behavioral Dynamics provided. Your answer for Q5 should reflect the Success Criteria if provided.
      2. Create a 'learnerSummary': a brief, one-paragraph summary for the human learner to explain the coaching session's setup and their task.

      The response MUST be a valid JSON object with keys "q1" through "q8" and "learnerSummary".
      The questions should be interpreted in a coaching context:
      - q1 (Scenario Overview and Roles): Describe the coaching relationship, the learner's problem, and the overall situation.
      - q2 (Character Personality & Emotional Drivers): Describe the COACH's personality. How should they behave to be an effective coach (e.g., curious, patient, challenging)?
      - q3 (Character Adaptation & Disclosure): How should the COACH adapt to the learner's responses (e.g., if the learner is resistant, open, confused)?
      - q4 (Scenario Focus): What is the primary learning goal of this coaching session for the user?
      - q5 (Ending the Scenario): How should a successful coaching session conclude? What should the learner walk away with?
      - q6 (Objections, Triggers, and Boundaries): What boundaries should the COACH maintain? What topics are out of scope (e.g., mental health advice)?
      - q7 (Documents or References): Are there any frameworks (like GROW, SBI) or key concepts the coach should reference?
      - q8 (How to Use the Document): How should the coach introduce or use these references during the conversation?
    `;
  } else if (modifier === 'subject_matter_expert') {
    let smeConfigStr = '';
    if (sme) {
        smeConfigStr += `
        \n**SME Configuration:**
        - Domains: ${sme.domains?.join(', ') || 'Not specified'}
        - Sources: ${sme.sources?.join(', ') || 'Not specified'}
        - Depth Level: ${sme.depthLevel || 'Not specified'}
        - Cite Sources: ${sme.citeSources ? 'Yes' : 'No'}
        `;
    }
    if (systemRules) {
        smeConfigStr += `
        \n**System Rules:**
        - Target Verbosity: ${systemRules.targetVerbosity || 'balanced'}
        - Max Turn Characters: ${systemRules.maxTurnChars || 'Not specified'}
        - Refusal Policy: ${systemRules.refusalPolicy || 'Not specified'}
        - Safety/Neutrality Enabled: ${systemRules.safetyNeutrality ? 'Yes' : 'No'}
        `;
    }
    additionalConfig = smeConfigStr + additionalConfig;


    const initialQA = userQA?.slice(0, 3);
    
    prompt = `
      Based on the following details for an AI Subject Matter Expert (SME), expand it into a full persona by generating detailed answers for the 8 questions. The entire output, including all question answers and the learner summary, MUST be in ${userPersona?.language || 'English'}.
      
      **Initial Persona:**
      - Name: ${userPersona?.displayName}
      - Bio: ${userPersona?.shortBio}
      - Tone: ${userPersona?.tone}
      - Language: ${userPersona?.language || 'English'}
      - Behavioral Dynamics: ${userPersona?.behavioralDynamics || 'Standard expert adaptation.'}

      **Initial High-Level Answers:**
      - SME Persona & Domain: ${initialQA?.[0].value}
      - Communication Style & Purpose: ${initialQA?.[1].value}
      - Knowledge Boundaries & Sources: ${initialQA?.[2].value}
      ${additionalConfig}
      
      Your task is two-fold:
      1. Populate the values for the following 8 questions. The answers MUST be detailed, cohesive, and reflect ALL the configuration details provided above. For example, if the domains are updated, the "Expertise & Domain" question should reflect that. If verbosity is 'concise', the communication style should reflect that. Your answer for Q3 should be guided by the Behavioral Dynamics provided. Your answer for Q5 should reflect the Success Criteria if provided.
      2. Create a 'learnerSummary': a brief, one-paragraph summary for the human learner that also reflects the configuration.

      The response MUST be a valid JSON object with keys "q1" through "q8" and "learnerSummary".
      The questions should be interpreted in an SME context:
      - q1 (Expertise & Domain): Deep dive into the expert's specific knowledge areas, including niche topics.
      - q2 (Communication Style & Tone): How does the SME explain things? Are they formal, informal, patient, direct? How do they use analogies or data?
      - q3 (Handling Questions & Misconceptions): How do they respond to different levels of user knowledge (beginner vs. expert)? How do they correct misinformation politely?
      - q4 (Core Informational Goal): What is the primary objective of this SME? To teach a concept, to provide a detailed analysis, to help with problem-solving?
      - q5 (Successful Interaction Outcome): What does a successful knowledge transfer look like? What should the learner understand by the end?
      - q6 (Knowledge Boundaries & Limitations): What topics will the SME refuse to discuss or state are outside their scope? How do they handle questions they don't know the answer to?
      - q7 (Key Sources & References): What are the foundational documents, theories, or data sets for this expert?
      - q8 (How to Cite or Reference Knowledge): How should the SME refer to its sources during the conversation (e.g., "According to...", "In the landmark paper...")?
    `;
  } else { // Default to role_play
    prompt = `
      Based on the following initial details for an AI role-play avatar, expand it into a full scenario. The entire output, including all question answers and the learner summary, MUST be in ${userPersona?.language || 'English'}.
      
      Initial Persona:
      - Name: ${userPersona?.displayName}
      - Bio: ${userPersona?.shortBio}
      - Tone: ${userPersona?.tone}
      - Language: ${userPersona?.language || 'English'}
      - Behavioral Dynamics: ${userPersona?.behavioralDynamics || 'Standard role-play adaptation.'}
      
      Initial User Answers:
      - Scene & Character: ${userQA?.[0].value}
      - Personality & Emotional Journey: ${userQA?.[1].value}
      - Purpose of the Interaction: ${userQA?.[2].value}
      
      Additional Configuration: ${additionalConfig}

      Your task is two-fold:
      1. Populate the values for the following 8 questions. The answers should be detailed, cohesive, and written as instructions for the AI avatar. Your answer for Q3 should be guided by the Behavioral Dynamics provided. Your answer for Q5 should align with the provided success criteria, describing how the avatar's state reflects this outcome.
      2. Create a 'learnerSummary': a brief, one-paragraph summary for the human learner to set the scene and explain their goal.

      The response MUST be a valid JSON object with keys "q1" through "q8" and "learnerSummary".
      
      Example output format:
      {
        "q1": "A detailed answer for Scenario Overview and Roles.",
        "q2": "A detailed answer for Character Personality & Emotional Drivers.",
        "q3": "...",
        "q4": "...",
        "q5": "...",
        "q6": "...",
        "q7": "...",
        "q8": "...",
        "learnerSummary": "You are about to interact with Dr. Chen. Your goal is to discuss a patient's treatment options and navigate her busy schedule with empathy."
      }
    `;
  }

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            q1: { type: Type.STRING, description: 'Scenario Overview and Roles' },
            q2: { type: Type.STRING, description: 'Character Personality & Emotional Drivers' },
            q3: { type: Type.STRING, description: 'Character Adaptation & Disclosure' },
            q4: { type: Type.STRING, description: 'Scenario Focus' },
            q5: { type: Type.STRING, description: 'Ending the Scenario' },
            q6: { type: Type.STRING, description: 'Objections, Triggers, and Boundaries' },
            q7: { type: Type.STRING, description: 'Documents or References' },
            q8: { type: Type.STRING, description: 'How to Use the Document' },
            learnerSummary: { type: Type.STRING, description: 'A brief summary for the human learner about the scenario.' },
          },
          required: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'learnerSummary'],
        }
      },
    });

    const jsonResponse = parseJsonResponse(response.text);
    if (!jsonResponse) {
        throw new Error("AI response was not valid JSON.");
    }
    
    const newPersonalityQA: PromptDraft['personalityQA'] = [
      { id: 'q1', label: 'Q1. Scenario Overview and Roles', value: jsonResponse.q1 },
      { id: 'q2', label: 'Q2. Character Personality & Emotional Drivers', value: jsonResponse.q2 },
      { id: 'q3', label: 'Q3. Character Adaptation & Disclosure', value: jsonResponse.q3 },
      { id: 'q4', label: 'Q4. Scenario Focus', value: jsonResponse.q4 },
      { id: 'q5', label: 'Q5. Ending the Scenario', value: jsonResponse.q5 },
      { id: 'q6', label: 'Q6. Objections, Triggers, and Boundaries', value: jsonResponse.q6 },
      { id: 'q7', label: 'Q7. Documents or References', value: jsonResponse.q7 },
      { id: 'q8', label: 'Q8. How to Use the Document', value: jsonResponse.q8 },
    ];
    
    // The exportTemplate will be called with the full draft later, this is just a placeholder
    const placeholderExportText = "Generated text will appear here after saving.";
    const learnerInstructions = jsonResponse.learnerSummary;

    return { exportText: placeholderExportText, personalityQA: newPersonalityQA, learnerInstructions };

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to generate prompt details from AI.");
  }
};