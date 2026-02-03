import { OpenAIEmbeddings } from '@langchain/openai';
import { CohereEmbeddings } from '@langchain/cohere';
import Store from 'electron-store';
import type {
  AppSettings,
  EmbeddingProvider,
  WindowState,
} from '../../shared/types';

// Access to stores - will be initialized from main
let secureStore: Store | null = null;
let appStore: Store<{
  windowState: WindowState;
  settings: AppSettings;
}> | null = null;

export function initEmbeddingStores(
  secure: Store,
  app: Store<{ windowState: WindowState; settings: AppSettings }>,
): void {
  secureStore = secure;
  appStore = app;
}

export async function createEmbeddings(texts: string[]): Promise<number[][]> {
  if (!secureStore || !appStore) {
    throw new Error('Embedding stores not initialized');
  }

  const settings = appStore.get('settings');
  const provider = settings.embedding.provider;

  switch (provider) {
    case 'openai':
      return createOpenAIEmbeddings(texts, settings.embedding.model);
    case 'cohere':
      return createCohereEmbeddings(texts, settings.embedding.model);
    case 'local':
      return createLocalEmbeddings(texts);
    default:
      throw new Error(`Unsupported embedding provider: ${provider}`);
  }
}

async function createOpenAIEmbeddings(
  texts: string[],
  model: string,
): Promise<number[][]> {
  const apiKey = secureStore!.get('apiKey.openai') as string;
  if (!apiKey) {
    throw new Error('OpenAI API key not configured');
  }

  const embeddings = new OpenAIEmbeddings({
    openAIApiKey: apiKey,
    modelName: model,
  });

  const vectors = await embeddings.embedDocuments(texts);
  return vectors;
}

async function createCohereEmbeddings(
  texts: string[],
  model: string,
): Promise<number[][]> {
  const apiKey = secureStore!.get('apiKey.cohere') as string;
  if (!apiKey) {
    throw new Error('Cohere API key not configured');
  }

  const embeddings = new CohereEmbeddings({
    apiKey: apiKey,
    model: model,
  });

  const vectors = await embeddings.embedDocuments(texts);
  return vectors;
}

async function createLocalEmbeddings(texts: string[]): Promise<number[][]> {
  // For local embeddings, we could use a local model like sentence-transformers
  // This is a placeholder that would need a local embedding service
  throw new Error(
    'Local embeddings not implemented. Please use OpenAI or Cohere.',
  );
}

export function getEmbeddingDimensions(
  provider: EmbeddingProvider,
  model: string,
): number {
  // Return known dimensions for common models
  const dimensions: Record<string, number> = {
    // OpenAI models
    'text-embedding-3-small': 1536,
    'text-embedding-3-large': 3072,
    'text-embedding-ada-002': 1536,
    // Cohere models
    'embed-english-v3.0': 1024,
    'embed-multilingual-v3.0': 1024,
    'embed-english-light-v3.0': 384,
    'embed-multilingual-light-v3.0': 384,
  };

  return dimensions[model] || 1536;
}
