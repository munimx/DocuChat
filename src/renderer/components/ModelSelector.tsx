import React, { useState, useRef, useEffect } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import type { LLMProvider } from '../../shared/types';

// Available models per provider
const LLM_MODELS: Record<
  LLMProvider,
  { id: string; name: string; short: string }[]
> = {
  openai: [
    { id: 'gpt-4-turbo-preview', name: 'GPT-4 Turbo', short: 'GPT-4T' },
    { id: 'gpt-4', name: 'GPT-4', short: 'GPT-4' },
    { id: 'gpt-4o', name: 'GPT-4o', short: 'GPT-4o' },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini', short: '4o Mini' },
    { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', short: 'GPT-3.5' },
  ],
  anthropic: [
    { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', short: 'Opus' },
    {
      id: 'claude-3-sonnet-20240229',
      name: 'Claude 3 Sonnet',
      short: 'Sonnet',
    },
    {
      id: 'claude-3-5-sonnet-20241022',
      name: 'Claude 3.5 Sonnet',
      short: '3.5 Sonnet',
    },
    { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku', short: 'Haiku' },
  ],
  cohere: [
    { id: 'command-r-plus', name: 'Command R+', short: 'R+' },
    { id: 'command-r', name: 'Command R', short: 'R' },
  ],
  local: [{ id: 'local-model', name: 'Local Model', short: 'Local' }],
};

// Provider display names
const PROVIDER_NAMES: Record<LLMProvider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  cohere: 'Cohere',
  local: 'Local',
};

interface ModelSelectorProps {
  compact?: boolean;
}

export default function ModelSelector({ compact = false }: ModelSelectorProps) {
  const { settings, updateSettings, apiKeyStatus } = useSettings();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Get available providers (those with API keys)
  const availableProviders = (
    Object.keys(apiKeyStatus) as LLMProvider[]
  ).filter((provider) => apiKeyStatus[provider]);

  // Get all available models grouped by provider
  const availableModels = availableProviders.flatMap((provider) =>
    LLM_MODELS[provider].map((model) => ({
      ...model,
      provider,
      providerName: PROVIDER_NAMES[provider],
    })),
  );

  // Find current model info
  const currentProvider = settings?.llm?.provider || 'openai';
  const currentModelId = settings?.llm?.model || 'gpt-4-turbo-preview';
  const currentModel = LLM_MODELS[currentProvider]?.find(
    (m) => m.id === currentModelId,
  ) || {
    id: currentModelId,
    name: currentModelId,
    short: currentModelId.split('-').slice(0, 2).join('-'),
  };

  const handleSelectModel = async (provider: LLMProvider, modelId: string) => {
    try {
      await updateSettings({
        llm: {
          provider,
          model: modelId,
          temperature: settings?.llm?.temperature ?? 0.4,
          maxTokens: settings?.llm?.maxTokens ?? 2048,
          topP: settings?.llm?.topP,
        },
      });
      setIsOpen(false);
    } catch (error) {
      console.error('Failed to update model:', error);
    }
  };

  if (availableModels.length === 0) {
    return (
      <div className='px-3 py-2 text-xs text-gray-400 dark:text-gray-500'>
        No API keys configured
      </div>
    );
  }

  return (
    <div className='relative' ref={dropdownRef}>
      {/* Trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className='flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg transition-colors'
        title={`Current model: ${currentModel.name}`}
      >
        <span className='font-medium'>
          {compact ? currentModel.short : currentModel.name}
        </span>
        <svg
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill='none'
          stroke='currentColor'
          viewBox='0 0 24 24'
        >
          <path
            strokeLinecap='round'
            strokeLinejoin='round'
            strokeWidth={2}
            d='M5 15l7-7 7 7'
          />
        </svg>
      </button>

      {/* Dropdown (opens upward) */}
      {isOpen && (
        <div className='absolute bottom-full left-0 mb-2 w-64 max-h-80 overflow-y-auto bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-xl shadow-lg z-50'>
          {availableProviders.map((provider) => (
            <div key={provider}>
              {/* Provider header */}
              <div className='px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-dark-900/50 sticky top-0'>
                {PROVIDER_NAMES[provider]}
              </div>
              {/* Models */}
              {LLM_MODELS[provider].map((model) => {
                const isSelected =
                  currentProvider === provider && currentModelId === model.id;
                return (
                  <button
                    key={model.id}
                    onClick={() => handleSelectModel(provider, model.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm transition-colors ${
                      isSelected
                        ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-700'
                    }`}
                  >
                    <span>{model.name}</span>
                    {isSelected && (
                      <svg
                        className='w-4 h-4'
                        fill='currentColor'
                        viewBox='0 0 24 24'
                      >
                        <path d='M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z' />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
