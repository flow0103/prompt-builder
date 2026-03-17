
import React, { useState, useEffect, useMemo } from 'react';
import { PromptDraft, Persona } from '../data/models';
import { exportTemplate } from '../logic/exportTemplate';
import { buildQ1toQ8, reflectQBack } from '../logic/q_builder';
import { XIcon, ChevronDownIcon, CopyIcon, CheckIcon } from './Icons';
import { TagInput } from './TagInput';
import { summarizeContent } from '../services/geminiService';
import { formatGestureDescription } from '../data/gestures';


type EditPanelProps = {
  prompt: PromptDraft;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedPrompt: PromptDraft) => Promise<void>;
};

const LANGUAGES = [
  'English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Dutch', 
  'Russian', 'Chinese (Simplified)', 'Japanese', 'Korean', 'Arabic', 'Hindi'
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

const findReflectionKey = (prompts: string[]): keyof typeof reflectionOptions => {
    const firstPrompt = prompts?.[0];
    if (!firstPrompt) return 'selfAwareness';
    for (const key in reflectionOptions) {
        if (reflectionOptions[key as keyof typeof reflectionOptions].prompts.includes(firstPrompt)) {
            return key as keyof typeof reflectionOptions;
        }
    }
    return 'selfAwareness';
};

const useDebounce = <T,>(value: T, delay: number): T => {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);
    return debouncedValue;
};

const FormSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 mb-6">
    <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-3 mb-4">{title}</h3>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
      {children}
    </div>
  </div>
);

const FormField: React.FC<{ label: string; children: React.ReactNode; fullWidth?: boolean }> = ({ label, children, fullWidth }) => (
  <div className={fullWidth ? 'md:col-span-2' : ''}>
    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
    {children}
  </div>
);


export const EditPanel: React.FC<EditPanelProps> = ({ prompt, isOpen, onSave, onClose }) => {
  const [draft, setDraft] = useState<PromptDraft>(() => JSON.parse(JSON.stringify(prompt)));
  const [qFields, setQFields] = useState<{ [key: string]: string }>(() => buildQ1toQ8(prompt));
  const [isSaving, setIsSaving] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [selectedReflectionKey, setSelectedReflectionKey] = useState<keyof typeof reflectionOptions>('selfAwareness');
  const [smeContent, setSmeContent] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);

  const debouncedDraft = useDebounce(draft, 300);
  const finalPromptPreview = useMemo(() => exportTemplate(debouncedDraft), [debouncedDraft]);

  useEffect(() => {
    if (isOpen) {
        const newDraft = JSON.parse(JSON.stringify(prompt));
        setDraft(newDraft);
        setQFields(buildQ1toQ8(newDraft));
        if (newDraft.modifier === 'coach' && newDraft.coach) {
            setSelectedReflectionKey(findReflectionKey(newDraft.coach.samplePrompts));
        }
    }
  }, [prompt, isOpen]);

  useEffect(() => {
    // Update Q-fields when draft is changed by form modifiers
    const newQFields = buildQ1toQ8(draft);
    // Preserve any user edits in Q-fields if the underlying value hasn't changed drastically
    const updatedFields = { ...newQFields };
    for (const key in qFields) {
        // A simple heuristic: if the generated text is very different, update it. Otherwise, keep user's text.
        // This prevents wiping user edits on minor modifier changes.
        if (Math.abs(newQFields[key]?.length - qFields[key]?.length) < 10) {
             updatedFields[key] = qFields[key];
        }
    }
    setQFields(updatedFields);
  }, [draft.persona, draft.roleplay, draft.sme, draft.coach, draft.systemRules]);

  if (!isOpen) return null;

  const handleReset = () => {
    const originalPrompt = JSON.parse(JSON.stringify(prompt));
    setDraft(originalPrompt);
    setQFields(buildQ1toQ8(originalPrompt));
  };

  const handleApplyChanges = async () => {
    setIsSaving(true);
    try {
      // The `draft` state already contains all local edits from modifiers and Q-fields.
      // We pass this refined draft to the regeneration service.
      await onSave(draft);
    } catch (error) {
      console.error("Failed to apply changes and regenerate:", error);
      alert("Failed to apply changes. Please check the console for details.");
    } finally {
      setIsSaving(false);
    }
  };
  
  const handleQChange = (key: string, value: string) => {
    setQFields(prev => ({ ...prev, [key]: value }));
    setDraft(prev => reflectQBack(prev, key, value));
  };

  const handleNestedChange = (section: keyof PromptDraft, field: string, value: any) => {
    setDraft(prev => {
        const newDraft = {
            ...prev,
            [section]: {
                ...(prev[section] as object),
                [field]: value,
            },
        };

        // If the tone is being changed, also update behavioral dynamics with gesture info
        if (section === 'persona' && field === 'tone') {
            const newTone = value as Persona['tone'];
            const gestureDescription = formatGestureDescription(newTone);
            
            // Overwrite behavioralDynamics with the new gesture description.
            // The user can still edit it manually in the textarea afterwards.
            (newDraft.persona as Persona).behavioralDynamics = gestureDescription;
        }

        return newDraft;
    });
  };

  const handleReflectionStyleChange = (key: keyof typeof reflectionOptions) => {
    setSelectedReflectionKey(key);
    handleNestedChange('coach', 'samplePrompts', reflectionOptions[key].prompts);
  };

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(finalPromptPreview).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  const handleSummarizeAndAddSource = async () => {
    if (!smeContent.trim()) return;
    setIsSummarizing(true);
    try {
        const summary = await summarizeContent(smeContent);
        
        const titledSummary = `Summary from provided source:\n${summary}`;

        handleNestedChange('sme', 'sources', [...(draft.sme?.sources || []), titledSummary]);
        
        setSmeContent(''); // Clear input on success
    } catch (error) {
        console.error('Summarization failed', error);
        alert('Failed to summarize content. Please check the console for details.');
    } finally {
        setIsSummarizing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-gray-50 rounded-2xl shadow-2xl w-full h-full max-w-5xl flex flex-col" onClick={e => e.stopPropagation()}>
        <header className="flex items-center justify-between p-4 border-b border-gray-200 bg-white rounded-t-2xl flex-shrink-0">
          <h2 className="text-xl font-bold text-gray-800">Edit Prompt: <span className="font-medium">{prompt.title}</span></h2>
          <button onClick={onClose} className="p-2 text-gray-500 rounded-full hover:bg-gray-100 hover:text-gray-800">
            <XIcon />
          </button>
        </header>

        <main className="flex-grow p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column: Modifiers */}
          <div className="flex flex-col gap-6">
            <FormSection title="Persona">
                <FormField label="Display Name"><input type="text" value={draft.persona.displayName} onChange={e => handleNestedChange('persona', 'displayName', e.target.value)} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                <FormField label="Audience (Learner)"><input type="text" placeholder="e.g., 'a new manager'" value={draft.persona.audience || ''} onChange={e => handleNestedChange('persona', 'audience', e.target.value)} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                <FormField label="Language"><select value={draft.persona.language} onChange={e => handleNestedChange('persona', 'language', e.target.value)} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white">{LANGUAGES.map(lang => <option key={lang} value={lang}>{lang}</option>)}</select></FormField>
                <FormField label="Tone"><select value={draft.persona.tone} onChange={e => handleNestedChange('persona', 'tone', e.target.value as any)} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white"><option value="neutral">Neutral</option><option value="warm">Warm</option><option value="strict">Strict</option><option value="playful">Playful</option></select></FormField>
                <FormField label="Short Bio" fullWidth><textarea value={draft.persona.shortBio} onChange={e => handleNestedChange('persona', 'shortBio', e.target.value)} rows={3} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                <FormField label="Behavioral Dynamics" fullWidth><textarea value={draft.persona.behavioralDynamics || ''} onChange={e => handleNestedChange('persona', 'behavioralDynamics', e.target.value)} rows={3} placeholder="E.g., 'If empathetic, be open. If rushed, be guarded.' (Gestures are auto-populated from Tone)" className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                <FormField label="Goals" fullWidth><TagInput values={draft.persona.goals} onChange={v => handleNestedChange('persona', 'goals', v)} placeholder="Add goal..." /></FormField>
                <FormField label="Constraints" fullWidth><TagInput values={draft.persona.constraints} onChange={v => handleNestedChange('persona', 'constraints', v)} placeholder="Add constraint..." /></FormField>
            </FormSection>

            {draft.modifier === 'subject_matter_expert' && draft.sme && (
                <FormSection title="Subject Matter Expert Configuration">
                    <FormField label="Add Knowledge Source (URL or Text)" fullWidth>
                        <textarea
                            value={smeContent}
                            onChange={e => setSmeContent(e.target.value)}
                            rows={5}
                            placeholder="Paste a URL or a block of text here..."
                            className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500"
                        />
                    </FormField>
                    <div className="md:col-span-2 flex justify-end">
                        <button
                            type="button"
                            onClick={handleSummarizeAndAddSource}
                            disabled={isSummarizing || !smeContent.trim()}
                            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg shadow-sm hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                        >
                            {isSummarizing ? 'Summarizing...' : 'Summarize & Add as Source'}
                        </button>
                    </div>
                    <div className="md:col-span-2">
                        <p className="text-xs text-gray-500 mt-1">The AI-generated summary will be added to the SME's sources and will appear in Q7.</p>
                    </div>
                </FormSection>
            )}

            {draft.modifier === 'role_play' && draft.roleplay && (
                <FormSection title="Role Play Configuration">
                    <FormField label="Setting" fullWidth><textarea value={draft.roleplay.setting} onChange={e => handleNestedChange('roleplay', 'setting', e.target.value)} rows={3} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                    <FormField label="Stakes" fullWidth><textarea value={draft.roleplay.stakes} onChange={e => handleNestedChange('roleplay', 'stakes', e.target.value)} rows={3} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                    <FormField label="Hidden Intent" fullWidth><textarea value={draft.roleplay.hiddenIntent || ''} onChange={e => handleNestedChange('roleplay', 'hiddenIntent', e.target.value)} rows={2} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                    <FormField label="Difficulty">
                        <div className="flex gap-2">{(['easy', 'standard', 'hard'] as const).map(d => (<button key={d} type="button" onClick={() => handleNestedChange('roleplay', 'difficulty', d)} className={`flex-1 px-3 py-2 text-sm rounded-lg border capitalize transition-colors ${draft.roleplay?.difficulty === d ? 'bg-blue-600 text-white border-blue-600 font-semibold' : 'bg-white hover:bg-gray-100'}`}>{d}</button>))}</div>
                    </FormField>
                </FormSection>
            )}

            {draft.modifier === 'coach' && draft.coach && (
                <FormSection title="Coach Configuration">
                    <FormField label="Values & Principles" fullWidth>
                        <TagInput
                            values={draft.coach.values}
                            onChange={(v) => handleNestedChange('coach', 'values', v)}
                            placeholder="Add value..."
                        />
                    </FormField>
                    <FormField label="Feedback Approach" fullWidth>
                        <select
                            value={draft.coach.feedbackMode}
                            onChange={(e) => handleNestedChange('coach', 'feedbackMode', e.target.value as any)}
                            className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                        >
                            <option value="descriptive">Descriptive & Behavior-Focused</option>
                            <option value="growth_mindset">Growth-Mindset Oriented</option>
                            <option value="framework_based">Framework-Based (e.g., SBI / GROW)</option>
                        </select>
                    </FormField>
                    <FormField label="Reflection Style" fullWidth>
                        <select
                            value={selectedReflectionKey}
                            onChange={(e) => handleReflectionStyleChange(e.target.value as keyof typeof reflectionOptions)}
                            className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                        >
                            {Object.entries(reflectionOptions).map(([key, { label }]) => (
                                <option key={key} value={key}>{label}</option>
                            ))}
                        </select>
                        <div className="mt-2 p-3 bg-gray-100 rounded-lg text-sm text-gray-600 space-y-1 border">
                            {reflectionOptions[selectedReflectionKey].prompts.map((p, i) => <p key={i} className="text-xs">“{p}”</p>)}
                        </div>
                    </FormField>
                </FormSection>
            )}

            <FormSection title="System Rules">
                <FormField label="Target Verbosity"><select value={draft.systemRules.targetVerbosity} onChange={e => handleNestedChange('systemRules', 'targetVerbosity', e.target.value as any)} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500"><option value="concise">Concise</option><option value="balanced">Balanced</option><option value="detailed">Detailed</option></select></FormField>
                <FormField label="Max Turn Chars"><input type="number" value={draft.systemRules.maxTurnChars || ''} onChange={e => handleNestedChange('systemRules', 'maxTurnChars', e.target.value ? parseInt(e.target.value) : undefined)} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                <FormField label="Success Criteria" fullWidth><textarea value={draft.systemRules.successCriteria || ''} onChange={e => handleNestedChange('systemRules', 'successCriteria', e.target.value)} rows={2} placeholder="e.g., The learner leaves with a clear action plan." className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                <FormField label="Refusal Policy" fullWidth><textarea value={draft.systemRules.refusalPolicy || ''} onChange={e => handleNestedChange('systemRules', 'refusalPolicy', e.target.value)} rows={3} className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500" /></FormField>
                <FormField label="Safety / Neutrality"><label className="flex items-center cursor-pointer p-2 rounded-lg hover:bg-gray-100 w-fit"><input type="checkbox" checked={draft.systemRules.safetyNeutrality} onChange={e => handleNestedChange('systemRules', 'safetyNeutrality', e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" /><span className="ml-2 text-sm text-gray-700">Enabled</span></label></FormField>
            </FormSection>
          </div>
          
          {/* Right Column: Q-Fields and Preview */}
          <div className="flex flex-col gap-6">
             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-3 mb-4">Scenario Fields (Q1-Q8)</h3>
                <div className="space-y-4">
                    {draft.personalityQA.map(qa => (
                        <div key={qa.id}>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{qa.label}</label>
                            <textarea
                                value={qFields[qa.id] || ''}
                                onChange={e => handleQChange(qa.id, e.target.value)}
                                rows={4}
                                className="w-full px-3 py-2 rounded-lg border-gray-300 shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm"
                            />
                        </div>
                    ))}
                </div>
             </div>
             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex flex-col flex-grow">
                <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-3 mb-4">Live Final Prompt Preview</h3>
                <textarea
                    readOnly
                    value={finalPromptPreview}
                    className="w-full h-full flex-grow resize-none p-3 rounded-lg bg-gray-100 border border-gray-200 text-xs text-gray-800 whitespace-pre-wrap font-mono focus:outline-none"
                />
             </div>
          </div>
        </main>

        <footer className="flex-shrink-0 p-4 bg-white border-t border-gray-200 flex justify-between items-center gap-3 rounded-b-2xl">
          <div>
            <button onClick={handleCopyToClipboard} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                {isCopied ? <><CheckIcon /> Copied!</> : <><CopyIcon /> Copy Prompt</>}
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50">Cancel</button>
            <button onClick={handleReset} className="px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50">Reset to Last Saved</button>
            <button onClick={handleApplyChanges} disabled={isSaving} className="px-6 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-wait">
                {isSaving ? 'Applying...' : 'Apply Changes'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
