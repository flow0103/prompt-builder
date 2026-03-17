
import React, { useState, useEffect } from 'react';
import { PromptDraft } from '../data/models';
import { EditIcon, SaveIcon, RefreshIcon, CopyIcon, DownloadIcon, CheckIcon, InjectIcon, XIcon } from './Icons';
import { exportTemplate } from '../logic/exportTemplate';

type VisualizerProps = {
  prompt: PromptDraft;
  onSave: (updatedPrompt: PromptDraft) => void;
  onEdit: () => void;
  onRegenerate: (prompt: PromptDraft) => Promise<void>;
};

// This function will be executed in the context of the target web page.
// It must be self-contained and not rely on any external scope.
function injectPromptIntoPage(promptText: string): boolean {
  const promptBox = document.getElementById("conversation-prompt-textbox");
  if (promptBox && (promptBox instanceof HTMLTextAreaElement || promptBox instanceof HTMLInputElement)) {
    promptBox.value = promptText;
    promptBox.dispatchEvent(new Event('input', { bubbles: true }));
    promptBox.focus();
    return true;
  }
  return false;
}

const MODIFIER_STYLES: { [key in PromptDraft['modifier']]: string } = {
  role_play: 'bg-blue-100 text-blue-800',
  subject_matter_expert: 'bg-green-100 text-green-800',
  coach: 'bg-yellow-100 text-yellow-800',
};

const Visualizer: React.FC<VisualizerProps> = ({ prompt, onSave, onEdit, onRegenerate }) => {
  const [title, setTitle] = useState(prompt.title);
  const [isDirty, setIsDirty] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isInjecting, setIsInjecting] = useState(false);
  const [injectStatus, setInjectStatus] = useState<'idle' | 'success' | 'error'>('idle');


  useEffect(() => {
    setTitle(prompt.title);
    setIsDirty(prompt.title !== title);
  }, [prompt]);

  useEffect(() => {
    if (title !== prompt.title) {
      setIsDirty(true);
    } else {
      setIsDirty(false);
    }
  }, [title, prompt.title]);

  const handleSave = () => {
    onSave({ ...prompt, title, updatedAt: Date.now() });
    setIsDirty(false);
  };
  
  const handleRegenerate = async () => {
    setIsRegenerating(true);
    await onRegenerate(prompt);
    setIsRegenerating(false);
  }

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(prompt.exportText).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([prompt.exportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${prompt.title.replace(/\s/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleInjectPrompt = async () => {
    // @ts-ignore - chrome is available in extension context
    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) {
        alert('This feature is only available when running as a Chrome Extension.');
        return;
    }

    setIsInjecting(true);
    setInjectStatus('idle');

    try {
        // @ts-ignore
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!tab?.url?.startsWith('https://copilotdesigner.talespin.io')) {
            alert('This feature can only be used on the Talespin Copilot Designer website.');
            setIsInjecting(false);
            return;
        }

        // @ts-ignore
        const injectionResults = await chrome.scripting.executeScript({
            target: { tabId: tab.id! },
            func: injectPromptIntoPage,
            args: [prompt.exportText],
        });

        if (injectionResults && injectionResults[0] && injectionResults[0].result === true) {
            setInjectStatus('success');
        } else {
            setInjectStatus('error');
            alert("Injection failed: Could not find the prompt input field (ID: conversation-prompt-textbox) on the page.");
        }
    } catch (error) {
        console.error('Error injecting prompt:', error);
        setInjectStatus('error');
        alert(`An error occurred while injecting the prompt: ${error}`);
    } finally {
        setIsInjecting(false);
        setTimeout(() => setInjectStatus('idle'), 2500);
    }
};

  const getInjectButtonContent = () => {
    if (isInjecting) {
        return <><RefreshIcon className="animate-spin" /> Injecting...</>;
    }
    switch (injectStatus) {
        case 'success':
            return <><CheckIcon /> Injected</>;
        case 'error':
            return <><XIcon className="w-5 h-5" /> Failed</>;
        default:
            return <><InjectIcon /> Inject Prompt</>;
    }
};

const getInjectButtonClass = () => {
    const baseClass = "flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 transition-colors duration-300";
    if (isInjecting) {
        return `${baseClass} text-white bg-blue-600 opacity-50 cursor-wait`;
    }
    switch (injectStatus) {
        case 'success':
            return `${baseClass} text-white bg-green-600 focus:ring-green-500`;
        case 'error':
            return `${baseClass} text-white bg-red-600 focus:ring-red-500`;
        default:
            return `${baseClass} text-white bg-blue-600 hover:bg-blue-700 focus:ring-blue-500`;
    }
};


  return (
    <div className="bg-white rounded-2xl shadow-lg w-full h-full flex flex-col">
      <div className="p-6 border-b border-gray-200">
        <div className="flex justify-between items-start gap-4">
          <div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-2xl font-bold text-gray-800 p-2 -m-2 rounded-lg hover:bg-gray-100 focus:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 w-full"
            />
            <div className="mt-2 flex items-center gap-2">
              <span className={`px-3 py-1 text-xs font-medium rounded-full ${MODIFIER_STYLES[prompt.modifier]}`}>
                {prompt.modifier.replace(/_/g, ' ')}
              </span>
              {isDirty && <span className="px-3 py-1 text-xs font-medium rounded-full bg-orange-100 text-orange-800">Unsaved Changes</span>}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {isDirty && (
              <button onClick={handleSave} className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm font-semibold px-4">
                <SaveIcon /> Save
              </button>
            )}
            <button onClick={onEdit} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors flex items-center gap-2 text-sm font-semibold border px-4 py-2">
              <EditIcon /> Edit
            </button>
          </div>
        </div>
      </div>

      <div className="flex-grow p-6 overflow-y-auto bg-gray-50/50">
        {prompt.learnerInstructions && (
          <div className="mb-8">
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Learner Instructions</h3>
            <div className="text-base text-gray-800 bg-yellow-50 p-5 rounded-xl border border-yellow-200 shadow-sm">
              <p>{prompt.learnerInstructions}</p>
            </div>
          </div>
        )}

        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Generated Prompt (For AI)</h3>
        <pre className="whitespace-pre-wrap font-mono text-sm text-gray-700 bg-white p-6 rounded-xl border border-gray-200 shadow-inner">
          {prompt.exportText}
        </pre>
      </div>

      <div className="p-4 bg-white border-t border-gray-200 flex items-center justify-end gap-3">
        <button 
            onClick={handleRegenerate} 
            disabled={isRegenerating}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-wait">
            <RefreshIcon className={isRegenerating ? 'animate-spin' : ''} />
            {isRegenerating ? 'Regenerating...' : 'Regenerate'}
        </button>
        <button 
            onClick={handleInjectPrompt}
            disabled={isInjecting || injectStatus !== 'idle'}
            className={getInjectButtonClass()}
        >
            {getInjectButtonContent()}
        </button>
        <button onClick={handleCopyToClipboard} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
            {isCopied ? <><CheckIcon /> Copied!</> : <><CopyIcon /> Copy</>}
        </button>
        <button onClick={handleDownloadTxt} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
            <DownloadIcon /> Export .txt
        </button>
      </div>
    </div>
  );
};

export default Visualizer;
