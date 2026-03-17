
import React, { useState } from 'react';
import { PromptDraft } from '../data/models';
import PromptList from './PromptList';
import { PlusIcon, SearchIcon } from './Icons';

type LeftPaneProps = {
  prompts: PromptDraft[];
  selectedPromptId: string | null;
  onSelectPrompt: (id: string) => void;
  onNewPrompt: () => void;
};

const LeftPane: React.FC<LeftPaneProps> = ({ prompts, selectedPromptId, onSelectPrompt, onNewPrompt }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredPrompts = prompts.filter(p =>
    p.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-white rounded-2xl shadow-lg w-full h-full flex flex-col p-4 space-y-4">
      <div className="flex items-center gap-2 p-2">
         <h1 className="text-xl font-bold text-gray-800">Prompt Builder</h1>
      </div>
      
      <button
        onClick={onNewPrompt}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white font-semibold rounded-xl shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition duration-300"
      >
        <PlusIcon className="w-5 h-5" />
        New Prompt
      </button>

      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <SearchIcon className="text-gray-400" />
        </div>
        <input
          type="text"
          placeholder="Search prompts..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
        />
      </div>

      <div className="flex-grow overflow-y-auto pr-1">
        <PromptList
          prompts={filteredPrompts}
          selectedPromptId={selectedPromptId}
          onSelect={onSelectPrompt}
        />
      </div>
    </div>
  );
};

export default LeftPane;
