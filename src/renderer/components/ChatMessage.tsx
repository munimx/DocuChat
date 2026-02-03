import React from 'react';
import ReactMarkdown from 'react-markdown';
import type { ChatMessage, SourceCitation } from '../../shared/types';

interface ChatMessageProps {
  message: ChatMessage;
  onSourceClick?: (source: SourceCitation) => void;
}

export default function ChatMessageComponent({
  message,
  onSourceClick,
}: ChatMessageProps) {
  const isUser = message.role === 'user';

  return (
    <div
      className={`flex gap-4 ${isUser ? 'flex-row-reverse' : ''} animate-slide-up`}
    >
      {/* Avatar */}
      <div
        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
          isUser
            ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'
            : 'bg-gray-100 dark:bg-dark-700 text-gray-600 dark:text-gray-400'
        }`}
      >
        {isUser ? (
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
              d='M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z'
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
              d='M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z'
            />
          </svg>
        )}
      </div>

      {/* Message content */}
      <div className={`flex-1 max-w-[80%] ${isUser ? 'text-right' : ''}`}>
        <div
          className={`inline-block px-4 py-3 rounded-2xl ${
            isUser
              ? 'bg-primary-600 text-white rounded-tr-sm'
              : 'bg-white dark:bg-dark-800 text-gray-900 dark:text-gray-100 rounded-tl-sm shadow-sm border border-gray-200 dark:border-dark-700'
          }`}
        >
          <div
            className={`prose prose-sm max-w-none ${isUser ? 'prose-invert' : 'dark:prose-invert'}`}
          >
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        </div>

        {/* Sources */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className='mt-2 flex flex-wrap gap-2'>
            <span className='text-xs text-gray-500 dark:text-gray-400'>
              Sources:
            </span>
            {message.sources.map((source: SourceCitation, index: number) => (
              <button
                key={index}
                onClick={() => onSourceClick?.(source)}
                className='inline-flex items-center gap-1 px-2 py-1 text-xs bg-gray-100 dark:bg-dark-700 text-gray-700 dark:text-gray-300 rounded-full hover:bg-gray-200 dark:hover:bg-dark-600 transition-colors'
              >
                <svg
                  className='w-3 h-3'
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
                <span className='truncate max-w-[150px]'>
                  {source.documentName}
                </span>
                <span className='text-gray-400 dark:text-gray-500'>
                  p.{source.pageNumber}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Timestamp and model */}
        <div
          className={`mt-1 flex items-center gap-2 text-xs text-gray-400 dark:text-gray-500 ${isUser ? 'justify-end' : ''}`}
        >
          <span>{new Date(message.createdAt).toLocaleTimeString()}</span>
          {message.model && <span>• {message.model}</span>}
        </div>
      </div>
    </div>
  );
}
