
export type Modifier = 'role_play' | 'subject_matter_expert' | 'coach';

export type QA = {
  id: string;
  label: string;
  help?: string;
  value: string;
};

export type Persona = {
  displayName: string;
  shortBio: string;
  goals: string[];
  constraints: string[];
  tone: 'neutral' | 'warm' | 'strict' | 'playful';
  language: string;
  audience?: string;
  behavioralDynamics?: string;
};

export type SMEConfig = {
  domains: string[];
  sources?: string[];
  depthLevel: 'overview' | 'practitioner' | 'expert';
  citeSources?: boolean;
};

export type CoachConfig = {
  values: string[];
  feedbackMode: 'descriptive' | 'growth_mindset' | 'framework_based';
  samplePrompts: string[];
};

export type RolePlayConfig = {
  setting: string;
  stakes: string;
  hiddenIntent?: string;
  difficulty: 'easy' | 'standard' | 'hard';
};

export type SystemRules = {
  safetyNeutrality: boolean;
  targetVerbosity: 'concise' | 'balanced' | 'detailed';
  maxTurnChars?: number;
  refusalPolicy?: string;
  successCriteria?: string;
};

export type PromptDraft = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  modifier: Modifier;
  persona: Persona;
  personalityQA: QA[];
  sme?: SMEConfig;
  coach?: CoachConfig;
  roleplay?: RolePlayConfig;
  systemRules: SystemRules;
  exportText: string;
  learnerInstructions?: string;
  version: number;
};
