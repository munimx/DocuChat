import { IpcMain, IpcMainInvokeEvent } from 'electron';
import Store from 'electron-store';
import { IPC_CHANNELS } from '../../shared/constants';
import type {
  AppSettings,
  SourceCitation,
  VectorDBProvider,
  WindowState,
} from '../../shared/types';
import {
  queryVectorStore,
  getVectorStoreStatus,
} from '../services/vectorStore';

export function registerVectorDBHandlers(
  ipcMain: IpcMain,
  store: Store<{ windowState: WindowState; settings: AppSettings }>,
): void {
  // Query vector store
  ipcMain.handle(
    IPC_CHANNELS.VECTORDB_QUERY,
    async (
      _event: IpcMainInvokeEvent,
      query: string,
      documentIds: string[],
      topK: number,
    ): Promise<SourceCitation[]> => {
      try {
        return await queryVectorStore(query, documentIds, topK);
      } catch (error) {
        console.error('Error querying vector store:', error);
        throw error;
      }
    },
  );

  // Get vector store status
  ipcMain.handle(
    IPC_CHANNELS.VECTORDB_STATUS,
    async (): Promise<{ connected: boolean; provider: VectorDBProvider }> => {
      try {
        const settings = store.get('settings');
        const connected = await getVectorStoreStatus();
        return {
          connected,
          provider: settings.vectorDB.provider,
        };
      } catch (error) {
        console.error('Error getting vector store status:', error);
        return {
          connected: false,
          provider: 'chromadb',
        };
      }
    },
  );
}
