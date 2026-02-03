import React, { useState, useEffect } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { useTheme } from '../contexts/ThemeContext';
import logo from '../assets/logo.png';
import type { VectorDBProvider, EmbeddingProvider } from '../../shared/types';

type LLMProvider = 'openai' | 'anthropic' | 'cohere' | 'local';

const EMBEDDING_MODELS = {
  openai: [
    { id: 'text-embedding-3-small', name: 'Text Embedding 3 Small' },
    { id: 'text-embedding-3-large', name: 'Text Embedding 3 Large' },
    { id: 'text-embedding-ada-002', name: 'Text Embedding Ada 002' },
  ],
  cohere: [
    { id: 'embed-english-v3.0', name: 'Embed English v3.0' },
    { id: 'embed-multilingual-v3.0', name: 'Embed Multilingual v3.0' },
  ],
};

export default function SettingsPage() {
  const { settings, updateSettings, setApiKey, getApiKey, hasApiKey, loading } =
    useSettings();
  const { theme, setTheme } = useTheme();

  const [apiKeys, setApiKeys] = useState<Record<LLMProvider, string>>({
    openai: '',
    anthropic: '',
    cohere: '',
    local: '',
  });
  const [showApiKeys, setShowApiKeys] = useState<Record<LLMProvider, boolean>>({
    openai: false,
    anthropic: false,
    cohere: false,
    local: false,
  });
  const [savingKey, setSavingKey] = useState<LLMProvider | null>(null);
  const [saved, setSaved] = useState<LLMProvider | null>(null);

  // Load existing API keys (masked)
  useEffect(() => {
    const loadKeys = async () => {
      const providers: LLMProvider[] = ['openai', 'anthropic', 'cohere'];
      for (const provider of providers) {
        const key = await getApiKey(provider);
        if (key) {
          setApiKeys((prev) => ({ ...prev, [provider]: '••••••••••••••••' }));
        }
      }
    };
    loadKeys();
  }, [getApiKey]);

  const handleSaveApiKey = async (provider: LLMProvider) => {
    const key = apiKeys[provider];
    if (!key || key === '••••••••••••••••') return;

    setSavingKey(provider);
    try {
      await setApiKey(provider, key);
      setApiKeys((prev) => ({ ...prev, [provider]: '••••••••••••••••' }));
      setSaved(provider);
      setTimeout(() => setSaved(null), 2000);
    } catch (error) {
      console.error('Failed to save API key:', error);
    } finally {
      setSavingKey(null);
    }
  };

  const handleClearApiKey = async (provider: LLMProvider) => {
    if (confirm(`Clear ${provider} API key?`)) {
      await setApiKey(provider, '');
      setApiKeys((prev) => ({ ...prev, [provider]: '' }));
    }
  };

  if (loading || !settings) {
    return (
      <div className='h-full flex items-center justify-center'>
        <div className='spinner' />
      </div>
    );
  }

  return (
    <div className='h-full overflow-y-auto bg-gray-50 dark:bg-dark-900'>
      <div className='max-w-3xl mx-auto p-6 space-y-8'>
        <div>
          <h1 className='text-2xl font-bold text-gray-900 dark:text-white'>
            Settings
          </h1>
          <p className='text-gray-600 dark:text-gray-400'>
            Configure DocuChat to your preferences
          </p>
        </div>

        {/* Appearance */}
        <section className='card p-6'>
          <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-4'>
            Appearance
          </h2>
          <div className='space-y-4'>
            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Theme
              </label>
              <div className='flex gap-3'>
                {(['light', 'dark', 'system'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTheme(t)}
                    className={`px-4 py-2 rounded-lg border transition-colors ${
                      theme === t
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400'
                        : 'border-gray-200 dark:border-dark-600 hover:border-gray-300 dark:hover:border-dark-500 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* API Keys */}
        <section className='card p-6'>
          <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-4'>
            API Keys
          </h2>
          <p className='text-sm text-gray-600 dark:text-gray-400 mb-6'>
            Enter your API keys to use different LLM providers. Keys are stored
            securely with encryption.
          </p>

          <div className='space-y-6'>
            {(['openai', 'anthropic', 'cohere'] as LLMProvider[]).map(
              (provider) => (
                <div key={provider}>
                  <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                    {provider === 'openai'
                      ? 'OpenAI'
                      : provider === 'anthropic'
                        ? 'Anthropic'
                        : 'Cohere'}{' '}
                    API Key
                    {hasApiKey(provider) && (
                      <span className='ml-2 text-green-600 dark:text-green-400 text-xs'>
                        ✓ Configured
                      </span>
                    )}
                  </label>
                  <div className='flex gap-2'>
                    <div className='flex-1 relative'>
                      <input
                        type={showApiKeys[provider] ? 'text' : 'password'}
                        value={apiKeys[provider]}
                        onChange={(e) =>
                          setApiKeys((prev) => ({
                            ...prev,
                            [provider]: e.target.value,
                          }))
                        }
                        placeholder={`Enter your ${provider} API key`}
                        className='input pr-10'
                      />
                      <button
                        type='button'
                        onClick={() =>
                          setShowApiKeys((prev) => ({
                            ...prev,
                            [provider]: !prev[provider],
                          }))
                        }
                        className='absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600'
                      >
                        {showApiKeys[provider] ? (
                          <svg
                            className='w-5 h-5'
                            fill='none'
                            stroke='currentColor'
                            viewBox='0 0 24 24'
                          >
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              strokeWidth={2}
                              d='M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21'
                            />
                          </svg>
                        ) : (
                          <svg
                            className='w-5 h-5'
                            fill='none'
                            stroke='currentColor'
                            viewBox='0 0 24 24'
                          >
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              strokeWidth={2}
                              d='M15 12a3 3 0 11-6 0 3 3 0 016 0z'
                            />
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              strokeWidth={2}
                              d='M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'
                            />
                          </svg>
                        )}
                      </button>
                    </div>
                    <button
                      onClick={() => handleSaveApiKey(provider)}
                      disabled={
                        savingKey === provider ||
                        !apiKeys[provider] ||
                        apiKeys[provider] === '••••••••••••••••'
                      }
                      className='btn btn-primary'
                    >
                      {savingKey === provider ? (
                        <div className='spinner' />
                      ) : saved === provider ? (
                        '✓ Saved'
                      ) : (
                        'Save'
                      )}
                    </button>
                    {hasApiKey(provider) && (
                      <button
                        onClick={() => handleClearApiKey(provider)}
                        className='btn btn-ghost text-red-600 dark:text-red-400'
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>
        </section>

        {/* Embedding Settings */}
        <section className='card p-6'>
          <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-4'>
            Embedding Configuration
          </h2>

          <div className='space-y-4'>
            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Provider
              </label>
              <select
                value={settings.embedding.provider}
                onChange={(e) => {
                  const provider = e.target.value as EmbeddingProvider;
                  const models =
                    EMBEDDING_MODELS[
                      provider as keyof typeof EMBEDDING_MODELS
                    ] || [];
                  updateSettings({
                    embedding: {
                      ...settings.embedding,
                      provider,
                      model: models[0]?.id || 'default',
                    },
                  });
                }}
                className='input'
              >
                <option value='openai'>OpenAI</option>
                <option value='cohere'>Cohere</option>
              </select>
            </div>

            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Model
              </label>
              <select
                value={settings.embedding.model}
                onChange={(e) =>
                  updateSettings({
                    embedding: { ...settings.embedding, model: e.target.value },
                  })
                }
                className='input'
              >
                {(
                  EMBEDDING_MODELS[
                    settings.embedding.provider as keyof typeof EMBEDDING_MODELS
                  ] || []
                ).map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Vector Database Settings */}
        <section className='card p-6'>
          <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-4'>
            Vector Database
          </h2>

          <div className='space-y-4'>
            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Provider
              </label>
              <select
                value={settings.vectorDB.provider}
                onChange={(e) =>
                  updateSettings({
                    vectorDB: {
                      ...settings.vectorDB,
                      provider: e.target.value as VectorDBProvider,
                    },
                  })
                }
                className='input'
              >
                <option value='chromadb'>ChromaDB (Local)</option>
                <option value='pinecone'>Pinecone (Cloud)</option>
              </select>
            </div>

            {settings.vectorDB.provider === 'pinecone' && (
              <>
                <div>
                  <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                    Pinecone API Key
                  </label>
                  <input
                    type='password'
                    placeholder='Enter your Pinecone API key'
                    value={settings.vectorDB.pinecone?.apiKey || ''}
                    onChange={(e) =>
                      updateSettings({
                        vectorDB: {
                          ...settings.vectorDB,
                          pinecone: {
                            ...settings.vectorDB.pinecone,
                            apiKey: e.target.value,
                            environment:
                              settings.vectorDB.pinecone?.environment || '',
                            indexName:
                              settings.vectorDB.pinecone?.indexName || '',
                          },
                        },
                      })
                    }
                    className='input'
                  />
                </div>
                <div>
                  <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                    Index Name
                  </label>
                  <input
                    type='text'
                    placeholder='docuchat'
                    value={settings.vectorDB.pinecone?.indexName || ''}
                    onChange={(e) =>
                      updateSettings({
                        vectorDB: {
                          ...settings.vectorDB,
                          pinecone: {
                            ...settings.vectorDB.pinecone!,
                            indexName: e.target.value,
                          },
                        },
                      })
                    }
                    className='input'
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {/* Retrieval Settings */}
        <section className='card p-6'>
          <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-4'>
            Retrieval Settings
          </h2>

          <div className='space-y-4'>
            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Chunk Size: {settings.chunking.chunkSize} characters
              </label>
              <input
                type='range'
                min='500'
                max='2000'
                step='100'
                value={settings.chunking.chunkSize}
                onChange={(e) =>
                  updateSettings({
                    chunking: {
                      ...settings.chunking,
                      chunkSize: parseInt(e.target.value),
                    },
                  })
                }
                className='w-full'
              />
            </div>

            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Chunk Overlap: {settings.chunking.chunkOverlap} characters
              </label>
              <input
                type='range'
                min='50'
                max='500'
                step='50'
                value={settings.chunking.chunkOverlap}
                onChange={(e) =>
                  updateSettings({
                    chunking: {
                      ...settings.chunking,
                      chunkOverlap: parseInt(e.target.value),
                    },
                  })
                }
                className='w-full'
              />
            </div>

            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Top K Results: {settings.retrieval.topK}
              </label>
              <input
                type='range'
                min='1'
                max='10'
                step='1'
                value={settings.retrieval.topK}
                onChange={(e) =>
                  updateSettings({
                    retrieval: {
                      ...settings.retrieval,
                      topK: parseInt(e.target.value),
                    },
                  })
                }
                className='w-full'
              />
            </div>

            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Score Threshold: {settings.retrieval.scoreThreshold}
              </label>
              <input
                type='range'
                min='0.5'
                max='0.95'
                step='0.05'
                value={settings.retrieval.scoreThreshold}
                onChange={(e) =>
                  updateSettings({
                    retrieval: {
                      ...settings.retrieval,
                      scoreThreshold: parseFloat(e.target.value),
                    },
                  })
                }
                className='w-full'
              />
            </div>
          </div>
        </section>

        {/* About */}
        <section className='card p-6'>
          <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-4'>
            About
          </h2>
          <div className='flex items-start gap-4'>
            <img src={logo} alt='DocuChat' className='w-12 h-12' />
            <div className='space-y-1 text-xs text-dark-500 dark:text-dark-400'>
              <p className='text-sm font-medium text-dark-800 dark:text-dark-200'>
                DocuChat
              </p>
              <p>Cross-Platform AI PDF Assistant</p>
              <p>Version 1.0.0</p>
              <p className='pt-2 text-dark-400 dark:text-dark-500'>
                Built with Electron, React & LangChain
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
