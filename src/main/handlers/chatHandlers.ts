import {
  IpcMain,
  BrowserWindow,
  IpcMainInvokeEvent,
  IpcMainEvent,
} from 'electron';
import Store from 'electron-store';
import { v4 as uuidv4 } from 'uuid';
import { IPC_CHANNELS } from '../../shared/constants';
import type {
  ChatMessage,
  ChatRequest,
  Conversation,
  AppSettings,
  WindowState,
  LLMProvider,
} from '../../shared/types';
import {
  insertConversation,
  getConversation,
  getAllConversations,
  deleteConversation,
  updateConversation,
  insertMessage,
  getMessagesByConversation,
  deleteMessagesByConversation,
  getDocument,
} from '../database/sqlite';
import { queryVectorStore } from '../services/vectorStore';
import { createLLMProvider, streamChat } from '../services/llmProvider';

export function registerChatHandlers(
  ipcMain: IpcMain,
  secureStore: Store,
  store: Store<{ windowState: WindowState; settings: AppSettings }>,
): void {
  // Send chat message (non-streaming)
  ipcMain.handle(
    IPC_CHANNELS.CHAT_SEND,
    async (
      _event: IpcMainInvokeEvent,
      request: ChatRequest,
    ): Promise<ChatMessage> => {
      try {
        const settings = store.get('settings');
        const apiKey = secureStore.get(
          `apiKey.${settings.llm.provider}`,
        ) as string;

        if (!apiKey && settings.llm.provider !== 'local') {
          throw new Error(
            `API key not configured for ${settings.llm.provider}`,
          );
        }

        // Get relevant context from vector store
        const documentIds = request.documentIds || [];
        console.log('Chat request - documentIds:', documentIds);
        console.log('Chat request - message:', request.message);

        const sources = await queryVectorStore(
          request.message,
          documentIds,
          settings.retrieval.topK,
        );

        console.log('Retrieved sources count:', sources.length);
        if (sources.length > 0) {
          console.log(
            'Sources:',
            JSON.stringify(
              sources.map((s) => ({
                doc: s.documentName,
                page: s.pageNumber,
                score: s.relevanceScore,
                contentPreview: s.content.substring(0, 100),
              })),
              null,
              2,
            ),
          );
        }

        // Build context from sources
        const context = sources
          .filter((s) => s.relevanceScore >= settings.retrieval.scoreThreshold)
          .map(
            (s) => `[${s.documentName} - Page ${s.pageNumber}]\n${s.content}`,
          )
          .join('\n\n---\n\n');

        console.log('Context length:', context.length);
        console.log('Score threshold:', settings.retrieval.scoreThreshold);

        // Create LLM and generate response
        const llm = createLLMProvider(settings.llm, apiKey);

        const systemPrompt = `You are a helpful AI assistant that answers questions based on the provided document context. 
Always cite your sources by mentioning the document name and page number when referencing information from the context.
If the context doesn't contain relevant information to answer the question, say so clearly.

Context:
${context}`;

        // Get conversation history
        const history = getMessagesByConversation(request.conversationId);

        const messages = [
          { role: 'system' as const, content: systemPrompt },
          ...history.map((m) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          })),
          { role: 'user' as const, content: request.message },
        ];

        const response = await llm.invoke(messages);

        // Save user message
        const userMessage: ChatMessage = {
          id: uuidv4(),
          conversationId: request.conversationId,
          role: 'user',
          content: request.message,
          createdAt: new Date().toISOString(),
        };
        insertMessage(userMessage);

        // Save assistant message
        const assistantMessage: ChatMessage = {
          id: uuidv4(),
          conversationId: request.conversationId,
          role: 'assistant',
          content: response.content as string,
          sources: sources.filter(
            (s) => s.relevanceScore >= settings.retrieval.scoreThreshold,
          ),
          model: settings.llm.model,
          createdAt: new Date().toISOString(),
        };
        insertMessage(assistantMessage);

        // Update conversation timestamp
        updateConversation(request.conversationId, {});

        return assistantMessage;
      } catch (error) {
        console.error('Error sending chat message:', error);
        throw error;
      }
    },
  );

  // Stream chat message
  ipcMain.on(
    IPC_CHANNELS.CHAT_STREAM,
    async (event: IpcMainEvent, request: ChatRequest) => {
      try {
        const settings = store.get('settings');
        const apiKey = secureStore.get(
          `apiKey.${settings.llm.provider}`,
        ) as string;

        if (!apiKey && settings.llm.provider !== 'local') {
          event.sender.send(
            IPC_CHANNELS.CHAT_STREAM_ERROR,
            `API key not configured for ${settings.llm.provider}`,
          );
          return;
        }

        // Get relevant context from vector store
        const documentIds = request.documentIds || [];
        console.log('[STREAM] Chat request - documentIds:', documentIds);

        const sources = await queryVectorStore(
          request.message,
          documentIds,
          settings.retrieval.topK,
        );

        console.log('[STREAM] Retrieved sources count:', sources.length);

        // Build context from sources
        const context = sources
          .filter((s) => s.relevanceScore >= settings.retrieval.scoreThreshold)
          .map(
            (s) => `[${s.documentName} - Page ${s.pageNumber}]\n${s.content}`,
          )
          .join('\n\n---\n\n');

        console.log('[STREAM] Context length:', context.length);
        console.log(
          '[STREAM] Score threshold:',
          settings.retrieval.scoreThreshold,
        );
        console.log(
          '[STREAM] Filtered sources:',
          sources.filter(
            (s) => s.relevanceScore >= settings.retrieval.scoreThreshold,
          ).length,
        );

        // Get conversation history
        const history = getMessagesByConversation(request.conversationId);

        const systemPrompt = `You are a helpful AI assistant that answers questions based on the provided document context. 
Always cite your sources by mentioning the document name and page number when referencing information from the context.
If the context doesn't contain relevant information to answer the question, say so clearly.

Context:
${context}`;

        // Save user message first
        const userMessage: ChatMessage = {
          id: uuidv4(),
          conversationId: request.conversationId,
          role: 'user',
          content: request.message,
          createdAt: new Date().toISOString(),
        };
        insertMessage(userMessage);

        let fullContent = '';

        await streamChat(
          settings.llm,
          apiKey,
          systemPrompt,
          history,
          request.message,
          (chunk: string) => {
            fullContent += chunk;
            event.sender.send(IPC_CHANNELS.CHAT_STREAM_CHUNK, chunk);
          },
        );

        // Save assistant message
        const assistantMessage: ChatMessage = {
          id: uuidv4(),
          conversationId: request.conversationId,
          role: 'assistant',
          content: fullContent,
          sources: sources.filter(
            (s) => s.relevanceScore >= settings.retrieval.scoreThreshold,
          ),
          model: settings.llm.model,
          createdAt: new Date().toISOString(),
        };
        insertMessage(assistantMessage);

        // Update conversation timestamp
        updateConversation(request.conversationId, {});

        event.sender.send(IPC_CHANNELS.CHAT_STREAM_END, assistantMessage);
      } catch (error) {
        console.error('Error streaming chat:', error);
        event.sender.send(
          IPC_CHANNELS.CHAT_STREAM_ERROR,
          (error as Error).message,
        );
      }
    },
  );

  // Create conversation
  ipcMain.handle(
    IPC_CHANNELS.CONVERSATION_CREATE,
    async (
      _event: IpcMainInvokeEvent,
      documentIds: string[],
    ): Promise<Conversation> => {
      try {
        // Generate title from document names
        const docNames = documentIds
          .map((id) => getDocument(id)?.name)
          .filter(Boolean)
          .slice(0, 2)
          .join(', ');

        const title = docNames || 'New Conversation';

        const conversation: Conversation = {
          id: uuidv4(),
          title: title.length > 50 ? title.substring(0, 47) + '...' : title,
          documentIds,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        insertConversation(conversation);
        return conversation;
      } catch (error) {
        console.error('Error creating conversation:', error);
        throw error;
      }
    },
  );

  // List conversations
  ipcMain.handle(
    IPC_CHANNELS.CONVERSATION_LIST,
    async (): Promise<Conversation[]> => {
      try {
        return getAllConversations();
      } catch (error) {
        console.error('Error listing conversations:', error);
        throw error;
      }
    },
  );

  // Get conversation
  ipcMain.handle(
    IPC_CHANNELS.CONVERSATION_GET,
    async (
      _event: IpcMainInvokeEvent,
      conversationId: string,
    ): Promise<Conversation | null> => {
      try {
        return getConversation(conversationId);
      } catch (error) {
        console.error('Error getting conversation:', error);
        throw error;
      }
    },
  );

  // Get conversation messages
  ipcMain.handle(
    IPC_CHANNELS.CONVERSATION_MESSAGES,
    async (
      _event: IpcMainInvokeEvent,
      conversationId: string,
    ): Promise<ChatMessage[]> => {
      try {
        return getMessagesByConversation(conversationId);
      } catch (error) {
        console.error('Error getting messages:', error);
        throw error;
      }
    },
  );

  // Delete conversation
  ipcMain.handle(
    IPC_CHANNELS.CONVERSATION_DELETE,
    async (
      _event: IpcMainInvokeEvent,
      conversationId: string,
    ): Promise<void> => {
      try {
        deleteMessagesByConversation(conversationId);
        deleteConversation(conversationId);
      } catch (error) {
        console.error('Error deleting conversation:', error);
        throw error;
      }
    },
  );
}
