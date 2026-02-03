import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import type {
  Conversation,
  ChatMessage,
  ChatRequest,
  SourceCitation,
} from '../../shared/types';

interface ChatContextType {
  conversations: Conversation[];
  currentConversation: Conversation | null;
  messages: ChatMessage[];
  loading: boolean;
  streaming: boolean;
  streamingContent: string;
  error: string | null;
  createConversation: (documentIds: string[]) => Promise<Conversation>;
  selectConversation: (conversationId: string) => Promise<void>;
  clearCurrentConversation: () => void;
  deleteConversation: (conversationId: string) => Promise<void>;
  sendMessage: (message: string, documentIds?: string[]) => Promise<void>;
  sendMessageStream: (message: string, documentIds?: string[]) => void;
  clearError: () => void;
  refreshConversations: () => Promise<void>;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] =
    useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Refs for stream listeners cleanup
  const cleanupRef = useRef<(() => void)[]>([]);

  // Load conversations on mount
  useEffect(() => {
    refreshConversations();

    return () => {
      // Cleanup stream listeners
      cleanupRef.current.forEach((cleanup) => cleanup());
    };
  }, []);

  const refreshConversations = useCallback(async () => {
    try {
      const convs = await window.electronAPI.conversation.list();
      setConversations(convs);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  }, []);

  const createConversation = useCallback(
    async (documentIds: string[]): Promise<Conversation> => {
      try {
        const conversation =
          await window.electronAPI.conversation.create(documentIds);
        await refreshConversations();
        setCurrentConversation(conversation);
        setMessages([]);
        return conversation;
      } catch (error) {
        console.error('Failed to create conversation:', error);
        throw error;
      }
    },
    [refreshConversations],
  );

  const selectConversation = useCallback(
    async (conversationId: string): Promise<void> => {
      try {
        setLoading(true);
        const conversation =
          await window.electronAPI.conversation.get(conversationId);
        if (conversation) {
          setCurrentConversation(conversation);
          const msgs =
            await window.electronAPI.conversation.messages(conversationId);
          setMessages(msgs);
        }
      } catch (error) {
        console.error('Failed to load conversation:', error);
        setError('Failed to load conversation');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const clearCurrentConversation = useCallback(() => {
    setCurrentConversation(null);
    setMessages([]);
  }, []);

  const deleteConversation = useCallback(
    async (conversationId: string): Promise<void> => {
      try {
        await window.electronAPI.conversation.delete(conversationId);
        await refreshConversations();

        if (currentConversation?.id === conversationId) {
          setCurrentConversation(null);
          setMessages([]);
        }
      } catch (error) {
        console.error('Failed to delete conversation:', error);
        throw error;
      }
    },
    [currentConversation, refreshConversations],
  );

  const sendMessage = useCallback(
    async (message: string, documentIds?: string[]): Promise<void> => {
      if (!currentConversation) {
        setError('No conversation selected');
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Add user message optimistically
        const tempUserMessage: ChatMessage = {
          id: `temp-${Date.now()}`,
          conversationId: currentConversation.id,
          role: 'user',
          content: message,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, tempUserMessage]);

        const request: ChatRequest = {
          conversationId: currentConversation.id,
          message,
          documentIds: documentIds || currentConversation.documentIds,
        };

        const response = await window.electronAPI.chat.send(request);

        // Update messages with actual response
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempUserMessage.id),
          { ...tempUserMessage, id: response.id.replace('assistant', 'user') },
          response,
        ]);

        await refreshConversations();
      } catch (error) {
        console.error('Failed to send message:', error);
        setError((error as Error).message || 'Failed to send message');
        // Remove optimistic message on error
        setMessages((prev) => prev.filter((m) => !m.id.startsWith('temp-')));
      } finally {
        setLoading(false);
      }
    },
    [currentConversation, refreshConversations],
  );

  const sendMessageStream = useCallback(
    (message: string, documentIds?: string[]): void => {
      if (!currentConversation) {
        setError('No conversation selected');
        return;
      }

      // Cleanup previous listeners
      cleanupRef.current.forEach((cleanup) => cleanup());
      cleanupRef.current = [];

      setStreaming(true);
      setStreamingContent('');
      setError(null);

      // Add user message optimistically
      const tempUserMessage: ChatMessage = {
        id: `temp-user-${Date.now()}`,
        conversationId: currentConversation.id,
        role: 'user',
        content: message,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, tempUserMessage]);

      // Setup stream listeners
      const chunkCleanup = window.electronAPI.chat.onStreamChunk((chunk) => {
        setStreamingContent((prev) => prev + chunk);
      });
      cleanupRef.current.push(chunkCleanup);

      const endCleanup = window.electronAPI.chat.onStreamEnd(
        (assistantMessage) => {
          setMessages((prev) => [
            ...prev.filter((m) => !m.id.startsWith('temp-')),
            { ...tempUserMessage, id: `user-${Date.now()}` },
            assistantMessage,
          ]);
          setStreaming(false);
          setStreamingContent('');
          refreshConversations();
        },
      );
      cleanupRef.current.push(endCleanup);

      const errorCleanup = window.electronAPI.chat.onStreamError((error) => {
        setError(error);
        setStreaming(false);
        setStreamingContent('');
        setMessages((prev) => prev.filter((m) => !m.id.startsWith('temp-')));
      });
      cleanupRef.current.push(errorCleanup);

      // Send the request
      const request: ChatRequest = {
        conversationId: currentConversation.id,
        message,
        documentIds: documentIds || currentConversation.documentIds,
      };
      window.electronAPI.chat.stream(request);
    },
    [currentConversation, refreshConversations],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return (
    <ChatContext.Provider
      value={{
        conversations,
        currentConversation,
        messages,
        loading,
        streaming,
        streamingContent,
        error,
        createConversation,
        selectConversation,
        clearCurrentConversation,
        deleteConversation,
        sendMessage,
        sendMessageStream,
        clearError,
        refreshConversations,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}
