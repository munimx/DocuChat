import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react';
import type { AppSettings, LLMProvider } from '../../shared/types';

interface SettingsContextType {
  settings: AppSettings | null;
  loading: boolean;
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>;
  setApiKey: (provider: LLMProvider, apiKey: string) => Promise<void>;
  getApiKey: (provider: LLMProvider) => Promise<string | null>;
  hasApiKey: (provider: LLMProvider) => boolean;
  apiKeyStatus: Record<LLMProvider, boolean>;
}

const defaultSettings: AppSettings = {
  theme: 'system',
  llm: {
    provider: 'openai',
    model: 'gpt-4-turbo-preview',
    temperature: 0.4,
    maxTokens: 4096,
  },
  vectorDB: {
    provider: 'chromadb',
    chromadb: {
      persistDirectory: '',
    },
  },
  embedding: {
    provider: 'openai',
    model: 'text-embedding-3-small',
    dimensions: 1536,
  },
  chunking: {
    chunkSize: 1000,
    chunkOverlap: 200,
  },
  retrieval: {
    topK: 5,
    scoreThreshold: 0.7,
  },
};

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined,
);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiKeyStatus, setApiKeyStatus] = useState<
    Record<LLMProvider, boolean>
  >({
    openai: false,
    anthropic: false,
    cohere: false,
    local: true, // Local doesn't need API key
  });

  // Load settings on mount
  useEffect(() => {
    async function loadSettings() {
      try {
        const loadedSettings = await window.electronAPI.settings.get();
        setSettings(loadedSettings);

        // Check API key status
        const providers: LLMProvider[] = ['openai', 'anthropic', 'cohere'];
        const status: Record<LLMProvider, boolean> = { ...apiKeyStatus };

        for (const provider of providers) {
          const key = await window.electronAPI.settings.getApiKey(provider);
          status[provider] = !!key;
        }
        setApiKeyStatus(status);
      } catch (error) {
        console.error('Failed to load settings:', error);
        setSettings(defaultSettings);
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  const updateSettings = useCallback(
    async (newSettings: Partial<AppSettings>) => {
      try {
        await window.electronAPI.settings.set(newSettings);
        setSettings((prev: AppSettings | null) =>
          prev ? { ...prev, ...newSettings } : defaultSettings,
        );
      } catch (error) {
        console.error('Failed to update settings:', error);
        throw error;
      }
    },
    [],
  );

  const setApiKey = useCallback(
    async (provider: LLMProvider, apiKey: string) => {
      try {
        await window.electronAPI.settings.setApiKey(provider, apiKey);
        setApiKeyStatus((prev) => ({ ...prev, [provider]: !!apiKey }));
      } catch (error) {
        console.error('Failed to set API key:', error);
        throw error;
      }
    },
    [],
  );

  const getApiKey = useCallback(
    async (provider: LLMProvider): Promise<string | null> => {
      try {
        return await window.electronAPI.settings.getApiKey(provider);
      } catch (error) {
        console.error('Failed to get API key:', error);
        return null;
      }
    },
    [],
  );

  const hasApiKey = useCallback(
    (provider: LLMProvider): boolean => {
      return apiKeyStatus[provider];
    },
    [apiKeyStatus],
  );

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        updateSettings,
        setApiKey,
        getApiKey,
        hasApiKey,
        apiKeyStatus,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
