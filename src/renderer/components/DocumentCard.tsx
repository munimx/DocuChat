import React from 'react';
import type { Document } from '../../shared/types';

interface DocumentCardProps {
  document: Document;
  onProcess?: () => void;
  onDelete?: () => void;
  progress?: { progress: number; status: string };
  selected?: boolean;
  onSelect?: () => void;
}

export default function DocumentCard({
  document,
  onProcess,
  onDelete,
  progress,
  selected,
  onSelect,
}: DocumentCardProps) {
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getStatusColor = (status: Document['embeddingStatus']) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
      case 'processing':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
      case 'failed':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
      default:
        return 'bg-gray-100 text-gray-700 dark:bg-dark-700 dark:text-gray-400';
    }
  };

  const getStatusText = (status: Document['embeddingStatus']) => {
    switch (status) {
      case 'completed':
        return 'Ready';
      case 'processing':
        return 'Processing';
      case 'failed':
        return 'Failed';
      default:
        return 'Pending';
    }
  };

  const isProcessing = document.embeddingStatus === 'processing' || progress;

  return (
    <div
      className={`card p-4 transition-all ${
        selected ? 'ring-2 ring-primary-500' : ''
      } ${onSelect ? 'cursor-pointer hover:shadow-md' : ''}`}
      onClick={onSelect}
    >
      <div className='flex items-start gap-3'>
        {/* PDF Icon */}
        <div className='flex-shrink-0 w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center'>
          <svg
            className='w-6 h-6 text-red-600 dark:text-red-400'
            fill='currentColor'
            viewBox='0 0 24 24'
          >
            <path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 2l5 5h-5V4zM8.5 13a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm0 4.5c1.5 0 2.5-.5 2.5-1.5h-5c0 1 1 1.5 2.5 1.5z' />
          </svg>
        </div>

        {/* Content */}
        <div className='flex-1 min-w-0'>
          <h3
            className='text-sm font-medium text-gray-900 dark:text-gray-100 truncate'
            title={document.name}
          >
            {document.name}
          </h3>
          <div className='mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400'>
            <span>{formatFileSize(document.size)}</span>
            {document.pageCount > 0 && (
              <>
                <span>•</span>
                <span>{document.pageCount} pages</span>
              </>
            )}
            {document.chunkCount && document.chunkCount > 0 && (
              <>
                <span>•</span>
                <span>{document.chunkCount} chunks</span>
              </>
            )}
          </div>

          {/* Progress bar */}
          {isProcessing && progress && (
            <div className='mt-2'>
              <div className='flex items-center justify-between text-xs mb-1'>
                <span className='text-gray-600 dark:text-gray-400'>
                  {progress.status}
                </span>
                <span className='text-gray-500 dark:text-gray-500'>
                  {progress.progress}%
                </span>
              </div>
              <div className='h-1.5 bg-gray-200 dark:bg-dark-600 rounded-full overflow-hidden'>
                <div
                  className='h-full bg-primary-500 rounded-full transition-all duration-300'
                  style={{ width: `${progress.progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Status badge */}
          {!isProcessing && (
            <div className='mt-2 flex items-center gap-2'>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(document.embeddingStatus)}`}
              >
                {getStatusText(document.embeddingStatus)}
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className='flex-shrink-0 flex items-center gap-1'>
          {document.embeddingStatus === 'pending' && onProcess && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onProcess();
              }}
              className='p-2 text-primary-600 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-900/20 rounded-lg transition-colors'
              title='Process document'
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
                  d='M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z'
                />
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
                />
              </svg>
            </button>
          )}
          {document.embeddingStatus === 'failed' && onProcess && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onProcess();
              }}
              className='p-2 text-yellow-600 dark:text-yellow-400 hover:bg-yellow-100 dark:hover:bg-yellow-900/20 rounded-lg transition-colors'
              title='Retry processing'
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
                  d='M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15'
                />
              </svg>
            </button>
          )}
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (confirm('Delete this document?')) {
                  onDelete();
                }
              }}
              className='p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-lg transition-colors'
              title='Delete document'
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
                  d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'
                />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
