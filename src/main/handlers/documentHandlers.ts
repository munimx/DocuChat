import { IpcMain, IpcMainInvokeEvent, app } from 'electron';
import Store from 'electron-store';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import { IPC_CHANNELS } from '../../shared/constants';
import type { Document, AppSettings, WindowState } from '../../shared/types';
import {
  insertDocument,
  getDocument,
  getAllDocuments,
  deleteDocument,
  updateDocument,
  deleteChunksByDocument,
} from '../database/sqlite';
import { processDocument } from '../services/documentProcessor';
import { deleteDocumentFromVectorStore } from '../services/vectorStore';

export function registerDocumentHandlers(
  ipcMain: IpcMain,
  _secureStore: Store,
  _store: Store<{ windowState: WindowState; settings: AppSettings }>,
): void {
  // Upload document
  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_UPLOAD,
    async (_event: IpcMainInvokeEvent, filePath: string): Promise<Document> => {
      try {
        const stats = fs.statSync(filePath);
        const fileName = path.basename(filePath);

        const document: Document = {
          id: uuidv4(),
          name: fileName,
          path: filePath,
          size: stats.size,
          pageCount: 0,
          embeddingStatus: 'pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        insertDocument(document);
        return document;
      } catch (error) {
        console.error('Error uploading document:', error);
        throw error;
      }
    },
  );

  // Upload document from buffer (for drag-and-drop in dev mode)
  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_UPLOAD_BUFFER,
    async (
      _event: IpcMainInvokeEvent,
      fileName: string,
      buffer: ArrayBuffer,
    ): Promise<Document> => {
      try {
        // Save the buffer to a temporary file in the app's user data directory
        const uploadsDir = path.join(app.getPath('userData'), 'uploads');
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
        }

        const uniqueFileName = `${uuidv4()}-${fileName}`;
        const filePath = path.join(uploadsDir, uniqueFileName);

        // Write the buffer to file
        fs.writeFileSync(filePath, Buffer.from(buffer));

        const stats = fs.statSync(filePath);

        const document: Document = {
          id: uuidv4(),
          name: fileName,
          path: filePath,
          size: stats.size,
          pageCount: 0,
          embeddingStatus: 'pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        insertDocument(document);
        return document;
      } catch (error) {
        console.error('Error uploading document from buffer:', error);
        throw error;
      }
    },
  );

  // Delete document
  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_DELETE,
    async (_event: IpcMainInvokeEvent, documentId: string): Promise<void> => {
      try {
        // Delete from vector store
        await deleteDocumentFromVectorStore(documentId);

        // Delete chunks from SQLite
        deleteChunksByDocument(documentId);

        // Delete document record
        deleteDocument(documentId);
      } catch (error) {
        console.error('Error deleting document:', error);
        throw error;
      }
    },
  );

  // List all documents
  ipcMain.handle(IPC_CHANNELS.DOCUMENT_LIST, async (): Promise<Document[]> => {
    try {
      return getAllDocuments();
    } catch (error) {
      console.error('Error listing documents:', error);
      throw error;
    }
  });

  // Get single document
  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_GET,
    async (
      _event: IpcMainInvokeEvent,
      documentId: string,
    ): Promise<Document | null> => {
      try {
        return getDocument(documentId);
      } catch (error) {
        console.error('Error getting document:', error);
        throw error;
      }
    },
  );

  // Process document (extract text, chunk, embed)
  ipcMain.handle(
    IPC_CHANNELS.DOCUMENT_PROCESS,
    async (event: IpcMainInvokeEvent, documentId: string): Promise<void> => {
      try {
        const document = getDocument(documentId);
        if (!document) {
          throw new Error('Document not found');
        }

        // Update status to processing
        updateDocument(documentId, { embeddingStatus: 'processing' });

        // Send progress update
        const sendProgress = (progress: number, status: string) => {
          event.sender.send(IPC_CHANNELS.DOCUMENT_PROGRESS, {
            documentId,
            progress,
            status,
          });
        };

        await processDocument(document, sendProgress);

        // Update status to completed
        updateDocument(documentId, { embeddingStatus: 'completed' });
      } catch (error) {
        console.error('Error processing document:', error);
        updateDocument(documentId, { embeddingStatus: 'failed' });
        throw error;
      }
    },
  );
}
