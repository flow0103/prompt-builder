
import React from 'react';
import { PromptDraft } from '../data/models';
import { MoreVerticalIcon } from './Icons';

type PromptListProps = {
  prompts: PromptDraft[];
  selectedPromptId: string | null;
  onSelect: (id: string) => void;
};

const MODIFIER_STYLES: { [key in PromptDraft['modifier']]: string } = {
  role_play: 'bg-blue-100 text-blue-800',
  subject_matter_expert: 'bg-green-100 text-green-800',
  coach: 'bg-yellow-100 text-yellow-800',
};

const PromptList: React.FC<PromptListProps> = ({ prompts, selectedPromptId, onSelect }) => {
  const sortedPrompts = [...prompts].sort((a, b) => b.updatedAt - a.updatedAt);
    
  const timeAgo = (timestamp: number) => {
    const seconds = Math.floor((new Date().getTime() - timestamp) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " years ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " months ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " days ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " hours ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " minutes ago";
    return "Just now";
  }

  return (
    <div className="space-y-2">
      {sortedPrompts.length > 0 ? (
        sortedPrompts.map(prompt => (
          <button
            key={prompt.id}
            onClick={() => onSelect(prompt.id)}
            className={`w-full text-left p-4 rounded-xl transition-colors duration-200 flex items-start justify-between gap-4 ${
              selectedPromptId === prompt.id ? 'bg-blue-100/50 ring-2 ring-blue-500' : 'hover:bg-gray-100'
            }`}
          >
            <div className="flex-grow overflow-hidden">
              <h3 className="font-semibold text-gray-800 truncate">{prompt.title}</h3>
              <div className="flex items-center gap-2 mt-2">
                <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${MODIFIER_STYLES[prompt.modifier]}`}>
                  {prompt.modifier.replace(/_/g, ' ')}
                </span>
                <p className="text-xs text-gray-500">{timeAgo(prompt.updatedAt)}</p>
              </div>
            </div>
            <button onClick={(e) => { e.stopPropagation(); alert('Menu clicked!'); }} className="p-1 text-gray-400 rounded-full hover:bg-gray-200 hover:text-gray-700 flex-shrink-0">
                <MoreVerticalIcon className="w-5 h-5" />
            </button>
          </button>
        ))
      ) : (
        <p className="text-center text-gray-500 p-4">No prompts found.</p>
      )}
    </div>
  );
};

export default PromptList;
