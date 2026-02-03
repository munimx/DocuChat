import React, { useState } from 'react';
import { useDocuments } from '../contexts/DocumentContext';
import FileDropzone from './FileDropzone';
import DocumentCard from './DocumentCard';
import type { Document } from '../../shared/types';

interface DocumentSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (documentIds: string[]) => void;
}

export default function DocumentSelectModal({
  isOpen,
  onClose,
  onSelect,
}: DocumentSelectModalProps) {
  const {
    documents,
    uploadDocumentFromDrop,
    processDocument,
    processingProgress,
  } = useDocuments();
  const [selectedDocs, setSelectedDocs] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<'existing' | 'upload'>('existing');
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  // Filter documents by search query
  const filterBySearch = (docs: typeof documents) => {
    if (!searchQuery.trim()) return docs;
    const query = searchQuery.toLowerCase();
    return docs.filter((doc) => doc.name.toLowerCase().includes(query));
  };

  const allReadyDocuments = documents.filter(
    (doc) => doc.embeddingStatus === 'completed',
  );
  const readyDocuments = filterBySearch(allReadyDocuments);
  const processingDocuments = filterBySearch(
    documents.filter((doc) => doc.embeddingStatus === 'processing'),
  );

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

  const handleStartChat = () => {
    if (selectedDocs.size > 0) {
      onSelect(Array.from(selectedDocs));
      onClose();
      setSelectedDocs(new Set());
    }
  };

  const handleFilesSelected = async (files: File[]) => {
    setUploading(true);
    try {
      for (const file of files) {
        const doc = await uploadDocumentFromDrop(file);
        await processDocument(doc.id);
        // Auto-select the newly uploaded document
        setSelectedDocs((prev) => new Set([...prev, doc.id]));
      }
      // Switch to existing tab to show the newly uploaded document
      setActiveTab('existing');
    } catch (error) {
      console.error('Failed to upload files:', error);
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center'>
      {/* Backdrop */}
      <div
        className='absolute inset-0 bg-black/50 backdrop-blur-sm'
        onClick={onClose}
      />

      {/* Modal */}
      <div className='relative bg-white dark:bg-dark-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden animate-fade-in'>
        {/* Header */}
        <div className='flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-dark-700'>
          <h2 className='text-xl font-semibold text-gray-900 dark:text-white'>
            Select Documents for Chat
          </h2>
          <button
            onClick={onClose}
            className='p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg transition-colors'
          >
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
          </button>
        </div>

        {/* Tabs */}
        <div className='flex border-b border-gray-200 dark:border-dark-700'>
          <button
            onClick={() => setActiveTab('existing')}
            className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
              activeTab === 'existing'
                ? 'text-primary-600 dark:text-primary-400 border-b-2 border-primary-600 dark:border-primary-400'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <span className='flex items-center justify-center gap-2'>
              <svg
                className='w-4 h-4'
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
              My Documents ({readyDocuments.length})
            </span>
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
              activeTab === 'upload'
                ? 'text-primary-600 dark:text-primary-400 border-b-2 border-primary-600 dark:border-primary-400'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <span className='flex items-center justify-center gap-2'>
              <svg
                className='w-4 h-4'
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
              Upload New
            </span>
          </button>
        </div>

        {/* Content */}
        <div className='p-6 overflow-y-auto max-h-[50vh]'>
          {activeTab === 'existing' ? (
            <>
              {readyDocuments.length === 0 &&
              processingDocuments.length === 0 ? (
                <div className='text-center py-12'>
                  <div className='w-16 h-16 mx-auto mb-4 bg-gray-100 dark:bg-dark-700 rounded-full flex items-center justify-center'>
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
                  <p className='text-gray-600 dark:text-gray-400 mb-4'>
                    No documents uploaded yet
                  </p>
                  <button
                    onClick={() => setActiveTab('upload')}
                    className='btn btn-primary'
                  >
                    Upload Your First Document
                  </button>
                </div>
              ) : (
                <div className='space-y-4'>
                  {/* Search */}
                  {allReadyDocuments.length > 0 && (
                    <div className='flex items-center justify-between pb-3 border-b border-gray-200 dark:border-dark-700'>
                      <div className='flex items-center gap-2 flex-1'>
                        {showSearch ? (
                          <input
                            type='text'
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder='Search documents...'
                            autoFocus
                            className='flex-1 px-3 py-1.5 text-sm bg-white dark:bg-dark-900 border border-gray-200 dark:border-dark-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-gray-900 dark:text-gray-100 placeholder:text-gray-400 transition-all'
                          />
                        ) : (
                          <span className='text-sm font-medium text-gray-700 dark:text-gray-300'>
                            {allReadyDocuments.length} document
                            {allReadyDocuments.length !== 1 ? 's' : ''}{' '}
                            available
                          </span>
                        )}
                        <button
                          onClick={() => {
                            setShowSearch(!showSearch);
                            if (showSearch) setSearchQuery('');
                          }}
                          className='p-2 text-gray-500 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg transition-colors flex-shrink-0'
                          title={
                            showSearch ? 'Close search' : 'Search documents'
                          }
                        >
                          {showSearch ? (
                            <svg
                              className='w-4 h-4'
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
                              className='w-4 h-4'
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
                      <span className='text-sm text-gray-500 dark:text-gray-400 ml-3'>
                        {selectedDocs.size} selected
                      </span>
                    </div>
                  )}
                  {searchQuery && readyDocuments.length === 0 && (
                    <p className='text-sm text-gray-500 dark:text-gray-400 text-center py-4'>
                      No documents match "{searchQuery}"
                    </p>
                  )}

                  {/* Document list */}
                  <div className='space-y-2'>
                    {readyDocuments.map((doc) => (
                      <DocumentCard
                        key={doc.id}
                        document={doc}
                        selected={selectedDocs.has(doc.id)}
                        onSelect={() => handleToggleSelect(doc.id)}
                      />
                    ))}

                    {/* Processing documents */}
                    {processingDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className='flex items-center gap-4 p-4 bg-gray-50 dark:bg-dark-700/50 rounded-xl opacity-60'
                      >
                        <div className='w-10 h-10 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg flex items-center justify-center'>
                          <div className='w-5 h-5 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin' />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='font-medium text-gray-700 dark:text-gray-300 truncate'>
                            {doc.name}
                          </p>
                          <p className='text-sm text-yellow-600 dark:text-yellow-400'>
                            {processingProgress[doc.id]?.status ||
                              'Processing...'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className='space-y-4'>
              <FileDropzone
                onFilesSelected={handleFilesSelected}
                disabled={uploading}
                multiple={true}
              />
              {uploading && (
                <div className='flex items-center justify-center gap-3 py-4'>
                  <div className='w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin' />
                  <span className='text-sm text-gray-600 dark:text-gray-400'>
                    Uploading and processing...
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className='flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-dark-700 bg-gray-50 dark:bg-dark-900/50'>
          <button onClick={onClose} className='btn btn-secondary'>
            Cancel
          </button>
          <button
            onClick={handleStartChat}
            disabled={selectedDocs.size === 0}
            className='btn btn-primary'
          >
            <svg
              className='w-4 h-4 mr-2'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z'
              />
            </svg>
            Start Chat with {selectedDocs.size} Document
            {selectedDocs.size !== 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
