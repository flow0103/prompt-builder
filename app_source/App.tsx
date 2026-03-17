

import React, { useState, useEffect, useCallback } from 'react';
import LeftPane from './components/LeftPane';
import Visualizer from './components/Visualizer';
import EmptyState from './components/EmptyState';
import NewWizard from './components/NewWizard';
import { EditPanel } from './components/EditPanel';
import { PromptDraft } from './data/models';
import { exportTemplate } from './logic/exportTemplate';
import { generateInitialPrompt } from './services/geminiService';

const App: React.FC = () => {
  const [prompts, setPrompts] = useState<PromptDraft[]>([]);
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<PromptDraft | null>(null);
  
  // Mock DB fetch on mount
  useEffect(() => {
    // In a real app, this would be `db.getPrompts()`
    setPrompts([]);
  }, []);
  
  const handleNewPrompt = () => {
    setIsWizardOpen(true);
  };

  const handleSavePrompt = (prompt: PromptDraft) => {
    const exists = prompts.some(p => p.id === prompt.id);
    if (exists) {
      setPrompts(prompts.map(p => (p.id === prompt.id ? prompt : p)));
    } else {
      setPrompts([...prompts, prompt]);
      setSelectedPromptId(prompt.id);
    }
    // In a real app, you'd call `db.savePrompt(prompt)`
  };

  const handleApplyAndRegenerate = async (editedDraft: PromptDraft) => {
    const { personalityQA: newQA, learnerInstructions } = await generateInitialPrompt(editedDraft);

    const finalDraft: PromptDraft = {
        ...editedDraft,
        personalityQA: newQA,
        learnerInstructions: learnerInstructions,
        updatedAt: Date.now(),
        version: editedDraft.version + 1,
    };
    
    finalDraft.exportText = exportTemplate(finalDraft);
    
    handleSavePrompt(finalDraft);
    setEditingPrompt(finalDraft);
  };

  const handleRegenerate = async (promptToRegen: PromptDraft) => {
    try {
        const { personalityQA: newQA, learnerInstructions } = await generateInitialPrompt(promptToRegen);

        const updatedDraft = {
            ...promptToRegen,
            personalityQA: newQA,
            learnerInstructions: learnerInstructions,
            updatedAt: Date.now(),
            version: promptToRegen.version + 1,
        };
        
        updatedDraft.exportText = exportTemplate(updatedDraft);
        handleSavePrompt(updatedDraft);

    } catch (error) {
        console.error("Failed to regenerate prompt", error);
        alert("Failed to regenerate prompt. See console for details.");
    }
  };


  const selectedPrompt = prompts.find(p => p.id === selectedPromptId) || null;

  return (
    <div className="h-screen w-screen p-4 md:p-6 lg:p-8 bg-gray-100 font-sans">
      <div className="mx-auto h-full max-w-screen-2xl">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-full">
          <div className="md:col-span-4 lg:col-span-3 h-full">
            <LeftPane
              prompts={prompts}
              selectedPromptId={selectedPromptId}
              onSelectPrompt={setSelectedPromptId}
              onNewPrompt={handleNewPrompt}
            />
          </div>
          <div className="md:col-span-8 lg:col-span-9 h-full">
            {selectedPrompt ? (
              <Visualizer 
                prompt={selectedPrompt} 
                onSave={handleSavePrompt}
                onEdit={() => setEditingPrompt(selectedPrompt)}
                onRegenerate={handleRegenerate}
              />
            ) : (
              <EmptyState onNew={handleNewPrompt} />
            )}
          </div>
        </div>
      </div>
      <NewWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onSave={handleSavePrompt}
      />
      {editingPrompt && (
        <EditPanel
          isOpen={!!editingPrompt}
          prompt={editingPrompt}
          onClose={() => setEditingPrompt(null)}
          onSave={handleApplyAndRegenerate}
        />
      )}
    </div>
  );
};

export default App;