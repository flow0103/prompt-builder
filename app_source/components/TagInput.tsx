
import React, { useState } from 'react';
import { XIcon } from './Icons';

export const TagInput: React.FC<{ values: string[]; onChange: (values: string[]) => void; placeholder?: string }> = ({ values, onChange, placeholder = "Add..." }) => {
    const [inputValue, setInputValue] = useState('');

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            const newTag = inputValue.trim();
            if (newTag && !(values || []).includes(newTag)) {
                onChange([...(values || []), newTag]);
            }
            setInputValue('');
        }
    };

    const removeTag = (tagToRemove: string) => {
        onChange((values || []).filter(tag => tag !== tagToRemove));
    };

    return (
        <div className="flex flex-wrap items-center gap-2 p-1.5 border border-gray-300 rounded-lg shadow-sm bg-white focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500">
            {(values || []).map(tag => (
                <span key={tag} className="flex items-center gap-1.5 bg-blue-100 text-blue-800 text-sm font-medium px-3 py-1 rounded-full">
                    {tag}
                    <button type="button" onClick={() => removeTag(tag)} className="text-blue-600 hover:text-blue-900 font-bold -mr-1 rounded-full focus:outline-none focus:bg-blue-200">
                        <XIcon className="w-3 h-3"/>
                    </button>
                </span>
            ))}
            <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className="flex-grow p-1 focus:outline-none bg-transparent text-sm"
            />
        </div>
    );
};
