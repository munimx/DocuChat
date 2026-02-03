import {
  contextBridge,
  ipcRenderer,
  IpcRendererEvent,
  webUtils,
} from 'electron';
import { IPC_CHANNELS } from '../shared/constants';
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
} from '../shared/types';

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Document operations
  document: {
    upload: (filePath: string): Promise<Document> =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_UPLOAD, filePath),
    uploadBuffer: (fileName: string, buffer: ArrayBuffer): Promise<Document> =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_UPLOAD_BUFFER, fileName, buffer),
    delete: (documentId: string): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_DELETE, documentId),
    list: (): Promise<Document[]> =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_LIST),
    get: (documentId: string): Promise<Document | null> =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_GET, documentId),
    process: (documentId: string): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.DOCUMENT_PROCESS, documentId),
    onProgress: (
      callback: (progress: {
        documentId: string;
        progress: number;
        status: string;
      }) => void,
    ) => {
      const handler = (
        _event: IpcRendererEvent,
        data: { documentId: string; progress: number; status: string },
      ) => callback(data);
      ipcRenderer.on(IPC_CHANNELS.DOCUMENT_PROGRESS, handler);
      return () =>
        ipcRenderer.removeAllListeners(IPC_CHANNELS.DOCUMENT_PROGRESS);
    },
  },

  // Chat operations
  chat: {
    send: (request: ChatRequest): Promise<ChatMessage> =>
      ipcRenderer.invoke(IPC_CHANNELS.CHAT_SEND, request),
    stream: (request: ChatRequest): void =>
      ipcRenderer.send(IPC_CHANNELS.CHAT_STREAM, request),
    onStreamChunk: (callback: (chunk: string) => void) => {
      const handler = (_event: IpcRendererEvent, chunk: string) =>
        callback(chunk);
      ipcRenderer.on(IPC_CHANNELS.CHAT_STREAM_CHUNK, handler);
      return () =>
        ipcRenderer.removeAllListeners(IPC_CHANNELS.CHAT_STREAM_CHUNK);
    },
    onStreamEnd: (callback: (message: ChatMessage) => void) => {
      const handler = (_event: IpcRendererEvent, message: ChatMessage) =>
        callback(message);
      ipcRenderer.on(IPC_CHANNELS.CHAT_STREAM_END, handler);
      return () => ipcRenderer.removeAllListeners(IPC_CHANNELS.CHAT_STREAM_END);
    },
    onStreamError: (callback: (error: string) => void) => {
      const handler = (_event: IpcRendererEvent, error: string) =>
        callback(error);
      ipcRenderer.on(IPC_CHANNELS.CHAT_STREAM_ERROR, handler);
      return () =>
        ipcRenderer.removeAllListeners(IPC_CHANNELS.CHAT_STREAM_ERROR);
    },
  },

  // Conversation operations
  conversation: {
    create: (documentIds: string[]): Promise<Conversation> =>
      ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_CREATE, documentIds),
    list: (): Promise<Conversation[]> =>
      ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_LIST),
    get: (conversationId: string): Promise<Conversation | null> =>
      ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_GET, conversationId),
    messages: (conversationId: string): Promise<ChatMessage[]> =>
      ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_MESSAGES, conversationId),
    delete: (conversationId: string): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_DELETE, conversationId),
  },

  // Settings operations
  settings: {
    get: (): Promise<AppSettings> =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
    set: (settings: Partial<AppSettings>): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, settings),
    setApiKey: (provider: LLMProvider, apiKey: string): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET_API_KEY, provider, apiKey),
    getApiKey: (provider: LLMProvider): Promise<string | null> =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET_API_KEY, provider),
  },

  // Vector DB operations
  vectorDB: {
    query: (
      query: string,
      documentIds: string[],
      topK: number,
    ): Promise<SourceCitation[]> =>
      ipcRenderer.invoke(IPC_CHANNELS.VECTORDB_QUERY, query, documentIds, topK),
    status: (): Promise<{ connected: boolean; provider: VectorDBProvider }> =>
      ipcRenderer.invoke(IPC_CHANNELS.VECTORDB_STATUS),
  },

  // App operations
  app: {
    getVersion: (): Promise<string> =>
      ipcRenderer.invoke(IPC_CHANNELS.APP_GET_VERSION),
    checkUpdate: (): Promise<UpdateInfo | null> =>
      ipcRenderer.invoke(IPC_CHANNELS.APP_CHECK_UPDATE),
    installUpdate: (): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.APP_INSTALL_UPDATE),
    openExternal: (url: string): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.APP_OPEN_EXTERNAL, url),
    selectFile: (): Promise<string | null> =>
      ipcRenderer.invoke(IPC_CHANNELS.APP_SELECT_FILE),
    selectDirectory: (): Promise<string | null> =>
      ipcRenderer.invoke(IPC_CHANNELS.APP_SELECT_DIRECTORY),
    getPathForFile: (file: File): string => {
      // Use Electron's webUtils to get the actual file path from a dropped File
      return webUtils.getPathForFile(file);
    },
    onUpdateAvailable: (callback: (info: UpdateInfo) => void) => {
      const handler = (_event: IpcRendererEvent, info: UpdateInfo) =>
        callback(info);
      ipcRenderer.on('update-available', handler);
      return () => ipcRenderer.removeAllListeners('update-available');
    },
    onUpdateDownloaded: (callback: (info: UpdateInfo) => void) => {
      const handler = (_event: IpcRendererEvent, info: UpdateInfo) =>
        callback(info);
      ipcRenderer.on('update-downloaded', handler);
      return () => ipcRenderer.removeAllListeners('update-downloaded');
    },
  },
});

// Type definitions for renderer process - declared for preload context
declare const window: { electronAPI: unknown };
