import { ChatOpenAI } from '@langchain/openai';
import { ChatAnthropic } from '@langchain/anthropic';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import {
  HumanMessage,
  SystemMessage,
  AIMessage,
} from '@langchain/core/messages';
import type { LLMConfig, ChatMessage } from '../../shared/types';

export function createLLMProvider(
  config: LLMConfig,
  apiKey: string,
): BaseChatModel {
  switch (config.provider) {
    case 'openai':
      return new ChatOpenAI({
        openAIApiKey: apiKey,
        modelName: config.model,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
      });

    case 'anthropic':
      return new ChatAnthropic({
        anthropicApiKey: apiKey,
        modelName: config.model,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
      });

    case 'local':
      // For local models, we'd use a compatible OpenAI-like endpoint
      return new ChatOpenAI({
        configuration: {
          baseURL: 'http://localhost:1234/v1', // Default LM Studio endpoint
        },
        modelName: config.model,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
      });

    default:
      throw new Error(`Unsupported LLM provider: ${config.provider}`);
  }
}

export async function streamChat(
  config: LLMConfig,
  apiKey: string,
  systemPrompt: string,
  history: ChatMessage[],
  userMessage: string,
  onChunk: (chunk: string) => void,
): Promise<void> {
  const llm = createLLMProvider(config, apiKey);

  const messages = [
    new SystemMessage(systemPrompt),
    ...history.map((msg) => {
      if (msg.role === 'user') {
        return new HumanMessage(msg.content);
      } else if (msg.role === 'assistant') {
        return new AIMessage(msg.content);
      }
      return new SystemMessage(msg.content);
    }),
    new HumanMessage(userMessage),
  ];

  const stream = await llm.stream(messages);

  for await (const chunk of stream) {
    if (chunk.content) {
      onChunk(chunk.content as string);
    }
  }
}

export const AVAILABLE_MODELS = {
  openai: [
    { id: 'gpt-4-turbo-preview', name: 'GPT-4 Turbo', contextWindow: 128000 },
    { id: 'gpt-4', name: 'GPT-4', contextWindow: 8192 },
    { id: 'gpt-4-32k', name: 'GPT-4 32K', contextWindow: 32768 },
    { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', contextWindow: 16385 },
    {
      id: 'gpt-3.5-turbo-16k',
      name: 'GPT-3.5 Turbo 16K',
      contextWindow: 16385,
    },
  ],
  anthropic: [
    {
      id: 'claude-3-opus-20240229',
      name: 'Claude 3 Opus',
      contextWindow: 200000,
    },
    {
      id: 'claude-3-sonnet-20240229',
      name: 'Claude 3 Sonnet',
      contextWindow: 200000,
    },
    {
      id: 'claude-3-haiku-20240307',
      name: 'Claude 3 Haiku',
      contextWindow: 200000,
    },
    { id: 'claude-2.1', name: 'Claude 2.1', contextWindow: 200000 },
  ],
  cohere: [
    { id: 'command-r-plus', name: 'Command R+', contextWindow: 128000 },
    { id: 'command-r', name: 'Command R', contextWindow: 128000 },
    { id: 'command', name: 'Command', contextWindow: 4096 },
    { id: 'command-light', name: 'Command Light', contextWindow: 4096 },
  ],
  local: [{ id: 'local-model', name: 'Local Model', contextWindow: 4096 }],
};
