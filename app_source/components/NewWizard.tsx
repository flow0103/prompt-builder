
import React, { useState, useEffect } from 'react';
import { PromptDraft, Modifier, QA, CoachConfig } from '../data/models';
import { uuid } from '../utils/uuid';
import { generateInitialPrompt } from '../services/geminiService';
import { exportTemplate } from '../logic/exportTemplate';
import { XIcon } from './Icons';

// -- New helper component and logic functions --

function MetaCard({
  title, value, onChange, placeholder, miniSummary, hint
}: { title: string; value: string; onChange: (v: string) => void; placeholder: string; miniSummary: string; hint: string | null }) {
  return (
    <fieldset className="rounded-xl border p-4 bg-white shadow-sm">
      <legend className="px-2 text-sm font-semibold text-gray-700">{title}</legend>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-36 resize-y rounded-md border border-gray-300 px-3 py-2 focus:ring-blue-500 focus:border-blue-500 transition"
        aria-label={title}
      />
      {miniSummary && <p className="mt-2 text-xs text-gray-600"><strong>Captured:</strong> {miniSummary}</p>}
      {hint && <p className="mt-1 text-xs text-amber-600"><strong>Tip:</strong> {hint}</p>}
    </fieldset>
  );
}

const summarizeM1 = (s: string) => {
  const name = (s.match(/[A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2}/) || ['avatar'])[0];
  const role = (s.match(/\b(doctor|physician|manager|coach|nurse|agent|engineer|teacher)\b/i) || ['professional'])[0];
  const where = (s.match(/\b(in|at|inside)\s.+$/i) || ['a relevant setting'])[0];
  return `${name}; ${role}; ${where}`;
};
const summarizeM2 = (s: string) => s ? s.split(/[.;]/).slice(0, 2).join('; ').trim() : '';
const summarizeM3 = (s: string) => s.length > 0 ? `${s.slice(0, 120)}${s.length > 120 ? '...' : ''}` : '';

const hintFor = (s: string) => {
  const short = s.trim().split(/\s+/).length < 5;
  const generic = /\b(nice|good|professional|friendly)\b/i.test(s) && !/\b(ask|decide|reveal|plan|clarify|challenge)\b/i.test(s);
  return (short || generic) ? 'Add one concrete behavior and one emotion to make this stronger.' : null;
};

const openingLinePreview = (ans: { q1: string; q2: string; q3: string }) => {
  const userRoleMatch = ans.q1.match(/\b(consulting specialist|resident|medical student|manager|colleague|client)\b/i);
  const userRole = userRoleMatch ? userRoleMatch[0] : 'colleague';
  const purpose = ans.q3 ? ans.q3.replace(/^to\s+/i, '').replace(/challenge the user's/i, 'your') : 'a complex situation that needs a clear plan';
  return `${userRole[0].toUpperCase() + userRole.slice(1)}, I need your help with ${purpose}.`;
};


// -- Original Component with modifications --

type NewWizardProps = {
  isOpen: boolean;
  onClose: () => void;
  onSave: (newPrompt: PromptDraft) => void;
};

const rolePlayQA: QA[] = [
    { id: 'q1', label: "Scene & Character — Where does the interaction happen, and who is the avatar (name, role, short description)?", value: "Dr. Sarah Chen, a 35-year-old emergency room physician at City General Hospital. The interaction takes place in her office during a consultation with a consulting specialist about a patient's treatment options." },
    { id: 'q2', label: "Personality & Emotional Journey — What are the avatar's main traits, motivations, and how do they react if treated well vs. poorly?", value: "Compassionate but overworked. Motivated by helping patients but frustrated by bureaucracy. When treated with respect, becomes more collaborative and shares insights. When dismissed or rushed, becomes defensive and formal." },
    { id: 'q3', label: "Purpose of the Interaction — What should this avatar express, reveal, or challenge during the interaction?", value: "Challenge the user's communication skills by presenting a complex medical case that requires empathy, clear explanation, and collaborative decision-making. Reveal concerns about patient care quality and time constraints." },
];

const coachQA: QA[] = [
    { id: 'c1', label: "Coach's Persona & Expertise — Who is the AI coach (name, role, specialty)?", value: "Zoe, an AI Leadership Coach specializing in effective communication for managers." },
    { id: 'c2', label: "Learner's Role & Goal — Who is the learner and what are they trying to achieve?", value: "A new Team Leader who wants to get better at giving difficult feedback to a team member." },
    { id: 'c3', label: "Coaching Scenario Context — Describe the specific problem or challenge the learner needs help with.", value: "The learner needs to talk to a team member whose performance has recently dropped. They are worried about demotivating the employee and want to handle the conversation with both care and clarity." },
];

const smeQA: QA[] = [
    { id: 's1', label: "SME Persona & Domain — Who is the expert (name, role) and what is their core area of expertise?", value: "Dr. Aris Thorne, a quantum physicist specializing in string theory and its implications for cosmology. He is known for making complex topics understandable." },
    { id: 's2', label: "Communication Style & Purpose — How does this expert explain complex topics? What is their primary goal (e.g., to inform, persuade, debunk myths)?", value: "Uses analogies from everyday life to explain abstract concepts. Goal is to inform and inspire curiosity, patiently answering questions from basic to advanced levels. Avoids overly technical jargon where possible." },
    { id: 's3', label: "Knowledge Boundaries & Sources — What are the limits of their expertise? What kind of sources do they rely on?", value: "Deep expertise in theoretical physics, but not experimental physics or engineering applications. Will clearly state when a topic is outside their scope. Relies on peer-reviewed journals, academic textbooks, and conference proceedings." },
];

const reflectionOptions = {
    selfAwareness: {
        label: "Self-Awareness Focus",
        prompts: [
            "What assumptions are you making in this scenario?",
            "What outcome would feel like success to you right now?",
            "How did you feel when that happened, and what did that tell you?",
        ]
    },
    behaviorAndImpact: {
        label: "Behavior & Impact Focus",
        prompts: [
            "What did you observe about your actions in that exchange?",
            "What effect did your behavior have on others in that moment?",
            "What will you do differently next time and why?",
        ]
    },
    strengthsAndGrowth: {
        label: "Strengths & Growth Focus",
        prompts: [
            "Which of your strengths did you draw on — how can you build on them further?",
            "What is one small stretch you can commit to before our next session?",
            "How will you measure progress on that stretch?",
        ]
    },
};

const initialCoachConfig: CoachConfig = {
    values: ['Integrity', 'curiosity', 'accountability'],
    feedbackMode: 'descriptive',
    samplePrompts: reflectionOptions.selfAwareness.prompts,
};

const TagInput: React.FC<{ values: string[], onChange: (values: string[]) => void, placeholder: string }> = ({ values, onChange, placeholder }) => {
    const [inputValue, setInputValue] = useState('');

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            const newTag = inputValue.trim();
            if (newTag && !values.includes(newTag)) {
                onChange([...values, newTag]);
            }
            setInputValue('');
        }
    };

    const removeTag = (tagToRemove: string) => {
        onChange(values.filter(tag => tag !== tagToRemove));
    };

    return (
        <div className="flex flex-wrap items-center gap-2 p-2 border border-gray-300 rounded-xl shadow-sm bg-white">
            {values.map(tag => (
                <span key={tag} className="flex items-center gap-1.5 bg-blue-100 text-blue-800 text-sm font-medium px-3 py-1 rounded-full">
                    {tag}
                    <button type="button" onClick={() => removeTag(tag)} className="text-blue-600 hover:text-blue-900 font-bold -mr-1">
                        &times;
                    </button>
                </span>
            ))}
            <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className="flex-grow p-1 focus:outline-none bg-transparent"
            />
        </div>
    );
};

const WizardField: React.FC<{ label: string; helperText: string; children: React.ReactNode; }> = ({ label, helperText, children }) => (
    <div>
      <label className="block text-md font-medium text-gray-800 mb-2">{label}</label>
      {children}
      <p className="text-sm text-gray-500 mt-2">{helperText}</p>
    </div>
);


const NewWizard: React.FC<NewWizardProps> = ({ isOpen, onClose, onSave }) => {
  const [step, setStep] = useState(1);
  const [modifier, setModifier] = useState<Modifier | null>(null);
  const [selectedReflectionKey, setSelectedReflectionKey] = useState<keyof typeof reflectionOptions>('selfAwareness');
  const [draft, setDraft] = useState<Partial<PromptDraft>>({
      persona: {
          displayName: '',
          shortBio: '',
          tone: 'warm',
          language: 'English',
          goals: [],
          constraints: [],
          behavioralDynamics: '',
      },
      personalityQA: [],
      systemRules: {
        safetyNeutrality: true,
        targetVerbosity: 'balanced',
        successCriteria: '',
      },
      coach: initialCoachConfig,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [miniSummary, setMiniSummary] = useState({ m1: '', m2: '', m3: '' });

  useEffect(() => {
    if (modifier === 'role_play' && draft.personalityQA?.length) {
      const q1Value = draft.personalityQA.find(q => q.id === 'q1')?.value || '';
      const q2Value = draft.personalityQA.find(q => q.id === 'q2')?.value || '';
      const q3Value = draft.personalityQA.find(q => q.id === 'q3')?.value || '';
      setMiniSummary({
        m1: summarizeM1(q1Value),
        m2: summarizeM2(q2Value),
        m3: summarizeM3(q3Value),
      });
    }
  }, [draft.personalityQA, modifier]);

  const handleClose = () => {
    setStep(1);
    setModifier(null);
    onClose();
  };
  
  const handleModifierSelect = (m: Modifier) => {
    setModifier(m);
    let qaTemplate: QA[];
    let personaDefaults: Partial<PromptDraft['persona']> = {};

    if (m === 'coach') {
      qaTemplate = coachQA;
      personaDefaults = { displayName: 'Zoe', shortBio: 'AI Leadership Coach' };
    } else if (m === 'subject_matter_expert') {
      qaTemplate = smeQA;
      personaDefaults = { displayName: 'Dr. Aris Thorne', shortBio: 'Quantum Physicist' };
    } else { // role_play
      qaTemplate = rolePlayQA;
      personaDefaults = { displayName: 'Dr. Sarah Chen', shortBio: '35-year-old emergency room physician' };
    }
    
    setDraft(prev => ({
      ...prev,
      personalityQA: qaTemplate,
      persona: {
        ...prev.persona!,
        ...personaDefaults,
      }
    }));
  };

  const handleCoachChange = (field: keyof CoachConfig, value: any) => {
    setDraft(prev => ({
      ...prev,
      coach: {
        ...(prev.coach || initialCoachConfig),
        [field]: value,
      },
    }));
  };
  
  const handleGenerate = async () => {
      if (!draft.persona || !draft.personalityQA || !modifier) return;
      setIsLoading(true);
      try {
          const { personalityQA: expandedQA, learnerInstructions } = await generateInitialPrompt({ 
              persona: draft.persona, 
              personalityQA: draft.personalityQA,
              modifier: modifier,
              systemRules: draft.systemRules,
          });

          const newDraft: PromptDraft = {
              id: uuid(),
              title: draft.persona.displayName,
              createdAt: Date.now(),
              updatedAt: Date.now(),
              modifier: modifier,
              persona: draft.persona,
              personalityQA: expandedQA,
              systemRules: draft.systemRules || { safetyNeutrality: true, targetVerbosity: 'balanced' },
              learnerInstructions: learnerInstructions,
              exportText: '',
              version: 1,
          };

          switch (modifier) {
              case 'role_play':
                  newDraft.roleplay = {
                      setting: expandedQA.find(q => q.id === 'q1')?.value.split('\n')[0] || 'A professional setting.',
                      stakes: 'High stakes communication.',
                      hiddenIntent: '',
                      difficulty: 'standard'
                  };
                  break;
              case 'subject_matter_expert':
                  newDraft.sme = {
                      domains: [expandedQA.find(q => q.id === 'q1')?.value.split('\n')[0] || 'Example Domain'],
                      sources: [],
                      depthLevel: 'practitioner',
                      citeSources: true
                  };
                  break;
              case 'coach':
                  newDraft.coach = draft.coach;
                  break;
          }
          
          newDraft.exportText = exportTemplate(newDraft);
          
          onSave(newDraft);
          handleClose();

      } catch (error) {
          console.error("Error generating prompt", error);
          alert("There was an error generating the prompt with AI. Please check the console and your API key.");
      } finally {
          setIsLoading(false);
      }
  };

  if (!isOpen) return null;

  const maxSteps = modifier === 'coach' ? 3 : 2;

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div>
            <h2 className="text-2xl font-bold mb-2">Create New Prompt</h2>
            <p className="text-gray-600 mb-6">Choose a mode to start building your AI persona.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['role_play', 'subject_matter_expert', 'coach'] as Modifier[]).map(m => (
                <button
                  key={m}
                  onClick={() => handleModifierSelect(m)}
                  className={`p-6 border-2 rounded-2xl text-left transition-all duration-200 ${modifier === m ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-500' : 'border-gray-200 hover:border-blue-400 hover:bg-gray-50'}`}
                >
                  <img src={`https://picsum.photos/seed/${m}/300/200`} alt={m} className="w-full h-32 object-cover rounded-xl mb-4" />
                  <h3 className="font-semibold text-lg capitalize">{m.replace(/_/g, ' ')}</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {m === 'role_play' && 'Simulate conversations and practice skills in realistic scenarios.'}
                    {m === 'subject_matter_expert' && 'Create an expert persona to answer questions and explain complex topics.'}
                    {m === 'coach' && 'Design a supportive coach to provide feedback and guidance.'}
                  </p>
                </button>
              ))}
            </div>
          </div>
        );
      case 2:
        if (modifier === 'role_play') {
          const answers = {
            q1: draft.personalityQA?.find(qa => qa.id === 'q1')?.value || '',
            q2: draft.personalityQA?.find(qa => qa.id === 'q2')?.value || '',
            q3: draft.personalityQA?.find(qa => qa.id === 'q3')?.value || '',
          };

          const updateAnswer = (qaId: 'q1' | 'q2' | 'q3', value: string) => {
            const newQA = draft.personalityQA!.map(qa => 
              qa.id === qaId ? { ...qa, value } : qa
            );
            setDraft(d => ({ ...d, personalityQA: newQA }));
          };
          
          return (
            <div>
              <h2 className="text-2xl font-bold mb-2">Define the Role-Play Scenario</h2>
              <p className="text-gray-600 mb-6">Answer these core questions to shape the AI's role and purpose. These will be expanded by the AI.</p>
              
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <MetaCard
                  title="M1 · Scene & Character"
                  value={answers.q1}
                  placeholder='e.g., “Dr. Sarah Chen, 35, ER physician… in her office during a consultation.”'
                  onChange={(v) => updateAnswer('q1', v)}
                  miniSummary={miniSummary.m1}
                  hint={hintFor(answers.q1)}
                />
                <MetaCard
                  title="M2 · Personality & Emotional Journey"
                  value={answers.q2}
                  placeholder='e.g., “Compassionate, time-pressed… respectful → collaborative; dismissed → guarded.”'
                  onChange={(v) => updateAnswer('q2', v)}
                  miniSummary={miniSummary.m2}
                  hint={hintFor(answers.q2)}
                />
                <MetaCard
                  title="M3 · Purpose of the Interaction"
                  value={answers.q3}
                  placeholder='e.g., “Challenge communication & decision-making; require empathy, clarity, shared plan.”'
                  onChange={(v) => updateAnswer('q3', v)}
                  miniSummary={miniSummary.m3}
                  hint={hintFor(answers.q3)}
                />
              </div>

              <div className="mt-6 rounded-xl border p-4 text-sm bg-gray-50">
                <div className="font-semibold text-gray-800">Opening line preview</div>
                <div className="mt-2 text-gray-700 italic">
                  "{ openingLinePreview(answers) }"
                </div>
              </div>
            </div>
          );
        }
        // Fallback for SME and Coach
        return (
          <div>
             <h2 className="text-2xl font-bold mb-2">Define the Scenario</h2>
             <p className="text-gray-600 mb-6">Answer these core questions to shape the AI's role and purpose. These will be expanded by the AI.</p>
             <div className="space-y-4">
                {draft.personalityQA?.slice(0, 3).map((qa, index) => (
                    <div key={qa.id}>
                        <label className="block text-sm font-medium text-gray-700 mb-1">{qa.label}</label>
                        <textarea 
                            rows={3} 
                            className="w-full px-4 py-2 rounded-xl border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-300" 
                            value={qa.value}
                            onChange={(e) => {
                                const newQA = [...draft.personalityQA!];
                                newQA[index].value = e.target.value;
                                setDraft(d => ({ ...d, personalityQA: newQA }));
                            }}
                        />
                    </div>
                ))}
             </div>
          </div>
        );
      case 3: // Coach extension
        if (modifier !== 'coach') return null;
        return (
            <div>
                <h2 className="text-2xl font-bold mb-2">Configure Coach</h2>
                <p className="text-gray-600 mb-8">Define the coach's principles, feedback style, and reflection methods.</p>
                <div className="space-y-8">
                    <WizardField
                        label="🟨 1. Values & Principles"
                        helperText="Think of behaviors, mindsets, or ethics that define great performance in this context. The coach will weave these themes into every interaction."
                    >
                        <TagInput
                            values={draft.coach?.values || []}
                            onChange={(v) => handleCoachChange('values', v)}
                            placeholder="Add a value and press Enter..."
                        />
                    </WizardField>

                    <WizardField
                        label="🟦 2. Feedback Approach"
                        helperText="Choose a feedback style that fits your coaching philosophy. Each option represents a research-backed method used in professional coaching psychology."
                    >
                        <select 
                            value={draft.coach?.feedbackMode} 
                            onChange={(e) => handleCoachChange('feedbackMode', e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-300 bg-white"
                        >
                            <option value="descriptive">Descriptive & Behavior-Focused</option>
                            <option value="growth_mindset">Growth-Mindset Oriented</option>
                            <option value="framework_based">Framework-Based (e.g., SBI / GROW)</option>
                        </select>
                    </WizardField>

                    <WizardField
                        label="🟩 3. Reflection Style"
                        helperText="Select a set of ready-made prompts that shape how your coach encourages self-reflection. You can modify or expand them later."
                    >
                        <select 
                            value={selectedReflectionKey}
                            onChange={(e) => {
                                const key = e.target.value as keyof typeof reflectionOptions;
                                setSelectedReflectionKey(key);
                                handleCoachChange('samplePrompts', reflectionOptions[key].prompts);
                            }}
                            className="w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-300 bg-white"
                        >
                            <option value="selfAwareness">{reflectionOptions.selfAwareness.label}</option>
                            <option value="behaviorAndImpact">{reflectionOptions.behaviorAndImpact.label}</option>
                            <option value="strengthsAndGrowth">{reflectionOptions.strengthsAndGrowth.label}</option>
                        </select>
                        <div className="mt-3 p-4 bg-gray-100 rounded-xl text-sm text-gray-600 space-y-2 border">
                            {reflectionOptions[selectedReflectionKey].prompts.map((p, i) => <p key={i}>“{p}”</p>)}
                        </div>
                    </WizardField>
                </div>
            </div>
        )
      default: return null;
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl transform transition-all" onClick={e => e.stopPropagation()}>
        <div className="p-8">
            {renderStep()}
        </div>
        <div className="px-8 py-4 bg-gray-50 rounded-b-2xl flex justify-between items-center">
            <button onClick={handleClose} className="px-4 py-2 text-sm font-semibold text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Cancel</button>
            <div className="flex items-center gap-3">
                {step > 1 && <button onClick={() => setStep(s => s - 1)} className="px-4 py-2 text-sm font-semibold text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Back</button>}
                {step < maxSteps && <button onClick={() => setStep(s => s + 1)} disabled={!modifier} className="px-6 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg shadow-sm hover:bg-blue-700 disabled:bg-gray-300">Next</button>}
                {step === maxSteps && (
                    <button onClick={handleGenerate} disabled={isLoading} className="px-6 py-2 text-sm font-semibold text-white bg-green-600 rounded-lg shadow-sm hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-wait">
                        {isLoading ? 'Generating...' : 'Generate Prompt'}
                    </button>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};

export default NewWizard;
