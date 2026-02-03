// Shared type definitions for DocuChat

// Document types
export interface Document {
  id: string;
  name: string;
  path: string;
  size: number;
  pageCount: number;
  createdAt: string;
  updatedAt: string;
  embeddingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  chunkCount?: number;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  content: string;
  pageNumber: number;
  chunkIndex: number;
  embedding?: number[];
  metadata: Record<string, unknown>;
}

// Chat types
export interface Conversation {
  id: string;
  title: string;
  documentIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  sources?: SourceCitation[];
  createdAt: string;
  model?: string;
  tokens?: {
    prompt: number;
    completion: number;
  };
}

export interface SourceCitation {
  documentId: string;
  documentName: string;
  pageNumber: number;
  content: string;
  relevanceScore: number;
}

// LLM Provider types
export type LLMProvider = 'openai' | 'anthropic' | 'cohere' | 'local';

export interface LLMConfig {
  provider: LLMProvider;
  model: string;
  temperature: number;
  maxTokens: number;
  topP?: number;
}

export interface LLMProviderConfig {
  openai?: {
    apiKey: string;
    model: string;
  };
  anthropic?: {
    apiKey: string;
    model: string;
  };
  cohere?: {
    apiKey: string;
    model: string;
  };
  local?: {
    endpoint: string;
    model: string;
  };
}

// Vector DB types
export type VectorDBProvider = 'chromadb' | 'pinecone';

export interface VectorDBConfig {
  provider: VectorDBProvider;
  chromadb?: {
    persistDirectory: string;
  };
  pinecone?: {
    apiKey: string;
    environment: string;
    indexName: string;
  };
}

// Embedding types
export type EmbeddingProvider = 'openai' | 'cohere' | 'local';

export interface EmbeddingConfig {
  provider: EmbeddingProvider;
  model: string;
  dimensions: number;
}

// Settings types
export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  llm: LLMConfig;
  vectorDB: VectorDBConfig;
  embedding: EmbeddingConfig;
  chunking: {
    chunkSize: number;
    chunkOverlap: number;
  };
  retrieval: {
    topK: number;
    scoreThreshold: number;
  };
}

// IPC Channel types
export interface IPCChannels {
  // Document operations
  'document:upload': (filePath: string) => Promise<Document>;
  'document:delete': (documentId: string) => Promise<void>;
  'document:list': () => Promise<Document[]>;
  'document:get': (documentId: string) => Promise<Document | null>;
  'document:process': (documentId: string) => Promise<void>;

  // Chat operations
  'chat:send': (message: ChatRequest) => Promise<ChatMessage>;
  'chat:stream': (message: ChatRequest) => void;
  'conversation:create': (documentIds: string[]) => Promise<Conversation>;
  'conversation:list': () => Promise<Conversation[]>;
  'conversation:get': (conversationId: string) => Promise<Conversation | null>;
  'conversation:messages': (conversationId: string) => Promise<ChatMessage[]>;
  'conversation:delete': (conversationId: string) => Promise<void>;

  // Settings operations
  'settings:get': () => Promise<AppSettings>;
  'settings:set': (settings: Partial<AppSettings>) => Promise<void>;
  'settings:setApiKey': (
    provider: LLMProvider,
    apiKey: string,
  ) => Promise<void>;
  'settings:getApiKey': (provider: LLMProvider) => Promise<string | null>;

  // Vector DB operations
  'vectordb:query': (
    query: string,
    documentIds: string[],
    topK: number,
  ) => Promise<SourceCitation[]>;
  'vectordb:status': () => Promise<{
    connected: boolean;
    provider: VectorDBProvider;
  }>;

  // App operations
  'app:getVersion': () => Promise<string>;
  'app:checkUpdate': () => Promise<UpdateInfo | null>;
  'app:installUpdate': () => Promise<void>;
  'app:openExternal': (url: string) => Promise<void>;
  'app:selectFile': () => Promise<string | null>;
  'app:selectDirectory': () => Promise<string | null>;
}

export interface ChatRequest {
  conversationId: string;
  message: string;
  documentIds?: string[];
}

export interface UpdateInfo {
  version: string;
  releaseNotes?: string;
  releaseDate?: string;
}

// Window state
export interface WindowState {
  width: number;
  height: number;
  x?: number;
  y?: number;
  isMaximized: boolean;
}
