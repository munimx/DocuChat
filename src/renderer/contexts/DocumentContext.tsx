import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react';
import type { Document } from '../../shared/types';

interface DocumentProgress {
  documentId: string;
  progress: number;
  status: string;
}

interface DocumentContextType {
  documents: Document[];
  loading: boolean;
  uploadDocument: (filePath: string) => Promise<Document>;
  uploadDocumentFromDrop: (file: File) => Promise<Document>;
  deleteDocument: (documentId: string) => Promise<void>;
  processDocument: (documentId: string) => Promise<void>;
  refreshDocuments: () => Promise<void>;
  getDocument: (documentId: string) => Document | undefined;
  processingProgress: Record<string, DocumentProgress>;
  selectFile: () => Promise<string | null>;
}

const DocumentContext = createContext<DocumentContextType | undefined>(
  undefined,
);

export function DocumentProvider({ children }: { children: React.ReactNode }) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingProgress, setProcessingProgress] = useState<
    Record<string, DocumentProgress>
  >({});

  // Load documents on mount
  useEffect(() => {
    refreshDocuments();

    // Listen for progress updates
    const unsubscribe = window.electronAPI.document.onProgress((progress) => {
      setProcessingProgress((prev) => ({
        ...prev,
        [progress.documentId]: progress,
      }));

      // Refresh documents when processing completes
      if (progress.progress === 100) {
        setTimeout(() => {
          refreshDocuments();
          // Clear progress after a delay
          setProcessingProgress((prev) => {
            const next = { ...prev };
            delete next[progress.documentId];
            return next;
          });
        }, 1000);
      }
    });

    return unsubscribe;
  }, []);

  const refreshDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const docs = await window.electronAPI.document.list();
      setDocuments(docs);
    } catch (error) {
      console.error('Failed to load documents:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const uploadDocument = useCallback(
    async (filePath: string): Promise<Document> => {
      try {
        const doc = await window.electronAPI.document.upload(filePath);
        await refreshDocuments();
        return doc;
      } catch (error) {
        console.error('Failed to upload document:', error);
        throw error;
      }
    },
    [refreshDocuments],
  );

  const uploadDocumentFromDrop = useCallback(
    async (file: File): Promise<Document> => {
      console.log(
        'uploadDocumentFromDrop: File received:',
        file.name,
        file.type,
        file.size,
      );

      // First try to get the native file path (works in production)
      try {
        const filePath = window.electronAPI.app.getPathForFile(file);
        console.log('uploadDocumentFromDrop: Got file path:', filePath);

        if (filePath) {
          return uploadDocument(filePath);
        }
      } catch (error) {
        console.log(
          'uploadDocumentFromDrop: getPathForFile failed, using buffer upload:',
          error,
        );
      }

      // Fallback: Read file as buffer and send to main process (works in dev mode)
      console.log('uploadDocumentFromDrop: Using buffer upload fallback');
      try {
        const buffer = await file.arrayBuffer();
        const doc = await window.electronAPI.document.uploadBuffer(
          file.name,
          buffer,
        );
        console.log(
          'uploadDocumentFromDrop: Buffer upload successful:',
          doc.id,
        );
        await refreshDocuments();
        return doc;
      } catch (error) {
        console.error('uploadDocumentFromDrop: Buffer upload failed:', error);
        throw new Error(
          `Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
    },
    [uploadDocument, refreshDocuments],
  );

  const deleteDocument = useCallback(
    async (documentId: string): Promise<void> => {
      try {
        await window.electronAPI.document.delete(documentId);
        await refreshDocuments();
      } catch (error) {
        console.error('Failed to delete document:', error);
        throw error;
      }
    },
    [refreshDocuments],
  );

  const processDocument = useCallback(
    async (documentId: string): Promise<void> => {
      try {
        // Initialize progress
        setProcessingProgress((prev) => ({
          ...prev,
          [documentId]: { documentId, progress: 0, status: 'Starting...' },
        }));

        await window.electronAPI.document.process(documentId);
      } catch (error) {
        console.error('Failed to process document:', error);
        setProcessingProgress((prev) => {
          const next = { ...prev };
          delete next[documentId];
          return next;
        });
        throw error;
      }
    },
    [],
  );

  const getDocument = useCallback(
    (documentId: string): Document | undefined => {
      return documents.find((doc) => doc.id === documentId);
    },
    [documents],
  );

  const selectFile = useCallback(async (): Promise<string | null> => {
    return window.electronAPI.app.selectFile();
  }, []);

  return (
    <DocumentContext.Provider
      value={{
        documents,
        loading,
        uploadDocument,
        uploadDocumentFromDrop,
        deleteDocument,
        processDocument,
        refreshDocuments,
        getDocument,
        processingProgress,
        selectFile,
      }}
    >
      {children}
    </DocumentContext.Provider>
  );
}

export function useDocuments() {
  const context = useContext(DocumentContext);
  if (context === undefined) {
    throw new Error('useDocuments must be used within a DocumentProvider');
  }
  return context;
}
