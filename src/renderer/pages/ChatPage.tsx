import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useChat } from '../contexts/ChatContext';
import { useDocuments } from '../contexts/DocumentContext';
import { useSettings } from '../contexts/SettingsContext';
import ChatMessage from '../components/ChatMessage';
import ChatInput from '../components/ChatInput';
import DocumentSelectModal from '../components/DocumentSelectModal';
import ModelSelector from '../components/ModelSelector';
import logo from '../assets/logo.png';
import type { SourceCitation } from '../../shared/types';

export default function ChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showDocumentModal, setShowDocumentModal] = useState(false);

  const {
    currentConversation,
    messages,
    loading,
    streaming,
    streamingContent,
    error,
    selectConversation,
    clearCurrentConversation,
    sendMessageStream,
    createConversation,
    clearError,
  } = useChat();

  const { documents } = useDocuments();
  const { hasApiKey, settings } = useSettings();

  // Load conversation if ID is provided, or clear if navigating to /chat
  useEffect(() => {
    if (conversationId) {
      if (conversationId !== currentConversation?.id) {
        selectConversation(conversationId);
      }
    } else {
      // No conversationId means we're on /chat - clear current conversation
      clearCurrentConversation();
    }
  }, [
    conversationId,
    currentConversation?.id,
    selectConversation,
    clearCurrentConversation,
  ]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  const handleSendMessage = (message: string) => {
    if (!currentConversation) {
      // Create a new conversation if none exists
      const readyDocIds = documents
        .filter((doc) => doc.embeddingStatus === 'completed')
        .map((doc) => doc.id);

      if (readyDocIds.length === 0) {
        navigate('/documents');
        return;
      }

      createConversation(readyDocIds).then((conv) => {
        navigate(`/chat/${conv.id}`);
        // Send message after navigation
        setTimeout(() => sendMessageStream(message), 100);
      });
    } else {
      sendMessageStream(message);
    }
  };

  const handleDocumentSelect = async (documentIds: string[]) => {
    const conversation = await createConversation(documentIds);
    navigate(`/chat/${conversation.id}`);
  };

  const handleSourceClick = (source: SourceCitation) => {
    // TODO: Open PDF viewer at the specific page
    console.log('Source clicked:', source);
  };

  const readyDocuments = documents.filter(
    (doc) => doc.embeddingStatus === 'completed',
  );
  const hasConfiguredProvider =
    settings?.llm?.provider && hasApiKey(settings.llm.provider);

  // Empty state - no conversation
  if (!currentConversation && !conversationId) {
    return (
      <div className='h-full flex flex-col bg-gray-50 dark:bg-dark-900'>
        {/* Main content area */}
        <div className='flex-1 flex flex-col items-center justify-center p-8'>
          <div className='max-w-md text-center'>
            <img src={logo} alt='DocuChat' className='w-24 h-24 mx-auto mb-6' />
            <h2 className='text-xl font-semibold text-dark-800 dark:text-white mb-2'>
              Start a New Chat
            </h2>
            <p className='text-dark-500 dark:text-dark-400 mb-6 text-sm'>
              Ask questions about your PDF documents using AI. Select documents
              to chat with or upload new ones.
            </p>

            {!hasConfiguredProvider && (
              <div className='mb-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg'>
                <p className='text-sm text-yellow-800 dark:text-yellow-200'>
                  ⚠️ Please configure your API key in{' '}
                  <button
                    onClick={() => navigate('/settings')}
                    className='underline font-medium hover:text-yellow-900 dark:hover:text-yellow-100'
                  >
                    Settings
                  </button>{' '}
                  to start chatting.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Input area with plus button */}
        <div className='flex-shrink-0 max-w-3xl mx-auto w-full p-4'>
          <div className='flex items-center gap-2 p-4 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-2xl shadow-sm'>
            <button
              onClick={() => setShowDocumentModal(true)}
              className='flex-shrink-0 p-2.5 bg-gray-100 dark:bg-dark-700 text-gray-600 dark:text-gray-400 rounded-lg hover:bg-gray-200 dark:hover:bg-dark-600 transition-colors'
              title='Select documents'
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
                  d='M12 4v16m8-8H4'
                />
              </svg>
            </button>
            {/* Model Selector */}
            <ModelSelector compact />
            <div className='flex-1 relative'>
              <input
                type='text'
                placeholder={
                  !hasConfiguredProvider
                    ? 'Configure API key in settings first...'
                    : 'Click + to select documents, then ask a question...'
                }
                disabled
                className='w-full px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-dark-900 border border-gray-200 dark:border-dark-600 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed placeholder:text-gray-400 dark:placeholder:text-gray-500'
              />
            </div>
            <button
              disabled
              className='flex-shrink-0 p-2.5 bg-primary-600 text-white rounded-lg opacity-50 cursor-not-allowed'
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
                  d='M12 19l9 2-9-18-9 18 9-2zm0 0v-8'
                />
              </svg>
            </button>
          </div>
          <p className='mt-2 text-center text-xs text-gray-500 dark:text-gray-400'>
            {readyDocuments.length} document
            {readyDocuments.length !== 1 ? 's' : ''} ready • Click + to select
          </p>
        </div>

        {/* Document Select Modal */}
        <DocumentSelectModal
          isOpen={showDocumentModal}
          onClose={() => setShowDocumentModal(false)}
          onSelect={handleDocumentSelect}
        />
      </div>
    );
  }

  return (
    <div className='h-full flex flex-col bg-gray-50 dark:bg-dark-900'>
      {/* Header */}
      <div className='flex-shrink-0 px-6 py-4 bg-white dark:bg-dark-800 border-b border-gray-200 dark:border-dark-700'>
        <h1 className='text-lg font-semibold text-gray-900 dark:text-white truncate'>
          {currentConversation?.title || 'Chat'}
        </h1>
        {currentConversation && (
          <p className='text-sm text-gray-500 dark:text-gray-400'>
            {currentConversation.documentIds.length} document
            {currentConversation.documentIds.length !== 1 ? 's' : ''}
          </p>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div className='flex-shrink-0 px-6 py-3 bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-800'>
          <div className='flex items-center justify-between'>
            <p className='text-sm text-red-700 dark:text-red-300'>{error}</p>
            <button
              onClick={clearError}
              className='text-red-500 hover:text-red-700 dark:hover:text-red-300'
            >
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
            </button>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className='flex-1 overflow-y-auto px-6 py-4'>
        <div className='max-w-3xl mx-auto space-y-6'>
          {messages.length === 0 && !streaming && (
            <div className='text-center py-12'>
              <p className='text-gray-500 dark:text-gray-400'>
                No messages yet. Start the conversation by asking a question.
              </p>
            </div>
          )}

          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              onSourceClick={handleSourceClick}
            />
          ))}

          {/* Streaming message */}
          {streaming && streamingContent && (
            <ChatMessage
              message={{
                id: 'streaming',
                conversationId: currentConversation?.id || '',
                role: 'assistant',
                content: streamingContent,
                createdAt: new Date().toISOString(),
              }}
            />
          )}

          {/* Loading indicator */}
          {streaming && !streamingContent && (
            <div className='flex gap-4 animate-pulse'>
              <div className='w-8 h-8 bg-gray-200 dark:bg-dark-700 rounded-full' />
              <div className='flex-1 space-y-2'>
                <div className='h-4 bg-gray-200 dark:bg-dark-700 rounded w-3/4' />
                <div className='h-4 bg-gray-200 dark:bg-dark-700 rounded w-1/2' />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className='flex-shrink-0 max-w-3xl mx-auto w-full'>
        <ChatInput
          onSend={handleSendMessage}
          disabled={loading || streaming || !hasConfiguredProvider}
          placeholder={
            !hasConfiguredProvider
              ? 'Configure API key in settings first...'
              : 'Ask a question about your documents...'
          }
          onAddDocument={() => setShowDocumentModal(true)}
        />
      </div>

      {/* Document Select Modal */}
      <DocumentSelectModal
        isOpen={showDocumentModal}
        onClose={() => setShowDocumentModal(false)}
        onSelect={handleDocumentSelect}
      />
    </div>
  );
}
