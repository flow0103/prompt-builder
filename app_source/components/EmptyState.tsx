
import React from 'react';
import { PlusIcon } from './Icons';

type EmptyStateProps = {
  onNew: () => void;
};

const EmptyState: React.FC<EmptyStateProps> = ({ onNew }) => {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-white rounded-2xl shadow-lg">
      <div className="p-4 bg-gray-100 rounded-full mb-4">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      </div>
      <h2 className="text-xl font-semibold text-gray-800 mb-2">Welcome to the AI Prompt Builder</h2>
      <p className="text-gray-500 max-w-sm mb-6">Select a prompt from the list on the left to view or edit it, or create a new one to get started.</p>
      <button
        onClick={onNew}
        className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition duration-300"
      >
        <PlusIcon className="w-5 h-5" />
        Create New Prompt
      </button>
    </div>
  );
};

export default EmptyState;
