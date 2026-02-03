import type {
  Document,
  Conversation,
  ChatMessage,
  ChatRequest,
  AppSettings,
  LLMProvider,
  SourceCitation,
  VectorDBProvider,
  UpdateInfo,
} from '../../shared/types';

export interface ElectronAPI {
  document: {
    upload: (filePath: string) => Promise<Document>;
    uploadBuffer: (fileName: string, buffer: ArrayBuffer) => Promise<Document>;
    delete: (documentId: string) => Promise<void>;
    list: () => Promise<Document[]>;
    get: (documentId: string) => Promise<Document | null>;
    process: (documentId: string) => Promise<void>;
    onProgress: (
      callback: (progress: {
        documentId: string;
        progress: number;
        status: string;
      }) => void,
    ) => () => void;
  };
  chat: {
    send: (request: ChatRequest) => Promise<ChatMessage>;
    stream: (request: ChatRequest) => void;
    onStreamChunk: (callback: (chunk: string) => void) => () => void;
    onStreamEnd: (callback: (message: ChatMessage) => void) => () => void;
    onStreamError: (callback: (error: string) => void) => () => void;
  };
  conversation: {
    create: (documentIds: string[]) => Promise<Conversation>;
    list: () => Promise<Conversation[]>;
    get: (conversationId: string) => Promise<Conversation | null>;
    messages: (conversationId: string) => Promise<ChatMessage[]>;
    delete: (conversationId: string) => Promise<void>;
  };
  settings: {
    get: () => Promise<AppSettings>;
    set: (settings: Partial<AppSettings>) => Promise<void>;
    setApiKey: (provider: LLMProvider, apiKey: string) => Promise<void>;
    getApiKey: (provider: LLMProvider) => Promise<string | null>;
  };
  vectorDB: {
    query: (
      query: string,
      documentIds: string[],
      topK: number,
    ) => Promise<SourceCitation[]>;
    status: () => Promise<{ connected: boolean; provider: VectorDBProvider }>;
  };
  app: {
    getVersion: () => Promise<string>;
    checkUpdate: () => Promise<UpdateInfo | null>;
    installUpdate: () => Promise<void>;
    openExternal: (url: string) => Promise<void>;
    selectFile: () => Promise<string | null>;
    selectDirectory: () => Promise<string | null>;
    getPathForFile: (file: File) => string;
    onUpdateAvailable: (callback: (info: UpdateInfo) => void) => () => void;
    onUpdateDownloaded: (callback: (info: UpdateInfo) => void) => () => void;
  };
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
