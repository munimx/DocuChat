// IPC Channel constants
export const IPC_CHANNELS = {
  // Document operations
  DOCUMENT_UPLOAD: 'document:upload',
  DOCUMENT_UPLOAD_BUFFER: 'document:upload:buffer',
  DOCUMENT_DELETE: 'document:delete',
  DOCUMENT_LIST: 'document:list',
  DOCUMENT_GET: 'document:get',
  DOCUMENT_PROCESS: 'document:process',
  DOCUMENT_PROGRESS: 'document:progress',

  // Chat operations
  CHAT_SEND: 'chat:send',
  CHAT_STREAM: 'chat:stream',
  CHAT_STREAM_CHUNK: 'chat:stream:chunk',
  CHAT_STREAM_END: 'chat:stream:end',
  CHAT_STREAM_ERROR: 'chat:stream:error',
  CONVERSATION_CREATE: 'conversation:create',
  CONVERSATION_LIST: 'conversation:list',
  CONVERSATION_GET: 'conversation:get',
  CONVERSATION_MESSAGES: 'conversation:messages',
  CONVERSATION_DELETE: 'conversation:delete',

  // Settings operations
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_SET_API_KEY: 'settings:setApiKey',
  SETTINGS_GET_API_KEY: 'settings:getApiKey',

  // Vector DB operations
  VECTORDB_QUERY: 'vectordb:query',
  VECTORDB_STATUS: 'vectordb:status',

  // App operations
  APP_GET_VERSION: 'app:getVersion',
  APP_CHECK_UPDATE: 'app:checkUpdate',
  APP_INSTALL_UPDATE: 'app:installUpdate',
  APP_OPEN_EXTERNAL: 'app:openExternal',
  APP_SELECT_FILE: 'app:selectFile',
  APP_SELECT_DIRECTORY: 'app:selectDirectory',
} as const;

export type IPCChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];
