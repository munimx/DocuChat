import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDocuments } from '../contexts/DocumentContext';
import { useChat } from '../contexts/ChatContext';
import FileDropzone from '../components/FileDropzone';
import DocumentCard from '../components/DocumentCard';

export default function DocumentsPage() {
  const navigate = useNavigate();
  const {
    documents,
    loading,
    uploadDocumentFromDrop,
    deleteDocument,
    processDocument,
    processingProgress,
    selectFile,
    uploadDocument,
  } = useDocuments();
  const { createConversation } = useChat();

  const [selectedDocs, setSelectedDocs] = useState<Set<string>>(new Set());
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  const handleFilesSelected = async (files: File[]) => {
    setUploading(true);
    try {
      for (const file of files) {
        const doc = await uploadDocumentFromDrop(file);
        // Auto-process after upload
        await processDocument(doc.id);
      }
    } catch (error) {
      console.error('Failed to upload files:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleBrowseFiles = async () => {
    const filePath = await selectFile();
    if (filePath) {
      setUploading(true);
      try {
        const doc = await uploadDocument(filePath);
        await processDocument(doc.id);
      } catch (error) {
        console.error('Failed to upload file:', error);
      } finally {
        setUploading(false);
      }
    }
  };

  const handleToggleSelect = (docId: string) => {
    setSelectedDocs((prev) => {
      const next = new Set(prev);
      if (next.has(docId)) {
        next.delete(docId);
      } else {
        next.add(docId);
      }
      return next;
    });
  };

  // Filter documents by search query
  const filterBySearch = (docs: typeof documents) => {
    if (!searchQuery.trim()) return docs;
    const query = searchQuery.toLowerCase();
    return docs.filter((doc) => doc.name.toLowerCase().includes(query));
  };

  const handleStartChat = async () => {
    if (selectedDocs.size === 0) return;

    const conversation = await createConversation(Array.from(selectedDocs));
    navigate(`/chat/${conversation.id}`);
  };

  const readyDocuments = filterBySearch(
    documents.filter((doc) => doc.embeddingStatus === 'completed'),
  );
  const pendingDocuments = filterBySearch(
    documents.filter((doc) => doc.embeddingStatus === 'pending'),
  );
  const processingDocuments = filterBySearch(
    documents.filter((doc) => doc.embeddingStatus === 'processing'),
  );
  const failedDocuments = filterBySearch(
    documents.filter((doc) => doc.embeddingStatus === 'failed'),
  );
  const totalReadyDocuments = documents.filter(
    (doc) => doc.embeddingStatus === 'completed',
  ).length;

  return (
    <div className='h-full overflow-y-auto bg-gray-50 dark:bg-dark-900'>
      <div className='max-w-4xl mx-auto p-6 space-y-6'>
        {/* Header */}
        <div className='flex items-center justify-between'>
          <div>
            <h1 className='text-2xl font-bold text-gray-900 dark:text-white'>
              Documents
            </h1>
            <p className='text-gray-600 dark:text-gray-400'>
              Upload and manage your PDF documents
            </p>
          </div>
          <div className='flex items-center gap-3'>
            {selectedDocs.size > 0 && (
              <button onClick={handleStartChat} className='btn btn-primary'>
                Chat with {selectedDocs.size} doc
                {selectedDocs.size !== 1 ? 's' : ''}
              </button>
            )}
            <button
              onClick={handleBrowseFiles}
              disabled={uploading}
              className='btn btn-secondary'
            >
              {uploading ? (
                <>
                  <div className='spinner mr-2' />
                  Uploading...
                </>
              ) : (
                <>
                  <svg
                    className='w-5 h-5 mr-2'
                    fill='none'
                    stroke='currentColor'
                    viewBox='0 0 24 24'
                  >
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth={2}
                      d='M12 4v16m8-8H4'
                    />
                  </svg>
                  Add Document
                </>
              )}
            </button>
          </div>
        </div>

        {/* Upload area */}
        <FileDropzone
          onFilesSelected={handleFilesSelected}
          disabled={uploading}
        />

        {/* Documents list */}
        {documents.length > 0 && (
          <div className='space-y-4'>
            {/* Ready documents */}
            {(readyDocuments.length > 0 ||
              (searchQuery && totalReadyDocuments > 0)) && (
              <div>
                <div className='flex items-center justify-between mb-3'>
                  <h2 className='text-lg font-semibold text-gray-900 dark:text-white'>
                    Ready to Chat ({readyDocuments.length})
                  </h2>
                  <div className='flex items-center gap-2'>
                    {showSearch && (
                      <input
                        type='text'
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder='Search documents...'
                        autoFocus
                        className='px-3 py-1.5 text-sm bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-gray-900 dark:text-gray-100 placeholder:text-gray-400 w-48 transition-all'
                      />
                    )}
                    <button
                      onClick={() => {
                        setShowSearch(!showSearch);
                        if (showSearch) setSearchQuery('');
                      }}
                      className='p-2 text-gray-500 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg transition-colors'
                      title={showSearch ? 'Close search' : 'Search documents'}
                    >
                      {showSearch ? (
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
                            d='M6 18L18 6M6 6l12 12'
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
                            d='M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'
                          />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
                {searchQuery && readyDocuments.length === 0 && (
                  <p className='text-sm text-gray-500 dark:text-gray-400 text-center py-4'>
                    No documents match "{searchQuery}"
                  </p>
                )}
                <div className='grid gap-3'>
                  {readyDocuments.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      document={doc}
                      onDelete={() => deleteDocument(doc.id)}
                      selected={selectedDocs.has(doc.id)}
                      onSelect={() => handleToggleSelect(doc.id)}
                      progress={processingProgress[doc.id]}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Processing documents */}
            {processingDocuments.length > 0 && (
              <div>
                <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-3'>
                  Processing ({processingDocuments.length})
                </h2>
                <div className='grid gap-3'>
                  {processingDocuments.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      document={doc}
                      progress={processingProgress[doc.id]}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Pending documents */}
            {pendingDocuments.length > 0 && (
              <div>
                <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-3'>
                  Pending ({pendingDocuments.length})
                </h2>
                <div className='grid gap-3'>
                  {pendingDocuments.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      document={doc}
                      onProcess={() => processDocument(doc.id)}
                      onDelete={() => deleteDocument(doc.id)}
                      progress={processingProgress[doc.id]}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Failed documents */}
            {failedDocuments.length > 0 && (
              <div>
                <h2 className='text-lg font-semibold text-gray-900 dark:text-white mb-3'>
                  Failed ({failedDocuments.length})
                </h2>
                <div className='grid gap-3'>
                  {failedDocuments.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      document={doc}
                      onProcess={() => processDocument(doc.id)}
                      onDelete={() => deleteDocument(doc.id)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Empty state */}
        {documents.length === 0 && !loading && (
          <div className='text-center py-12'>
            <div className='w-16 h-16 mx-auto mb-4 bg-gray-100 dark:bg-dark-800 rounded-full flex items-center justify-center'>
              <svg
                className='w-8 h-8 text-gray-400'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'
                />
              </svg>
            </div>
            <h3 className='text-lg font-medium text-gray-900 dark:text-white mb-1'>
              No documents yet
            </h3>
            <p className='text-gray-500 dark:text-gray-400'>
              Upload PDF documents to start chatting with AI
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
