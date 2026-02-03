import Database from 'better-sqlite3';
import { app } from 'electron';
import path from 'path';
import type {
  Document,
  Conversation,
  ChatMessage,
  DocumentChunk,
} from '../../shared/types';

let db: Database.Database;

export function initDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const dbPath = path.join(app.getPath('userData'), 'docuchat.db');
      db = new Database(dbPath);

      // Enable WAL mode for better performance
      db.pragma('journal_mode = WAL');

      // Create tables
      db.exec(`
        -- Documents table
        CREATE TABLE IF NOT EXISTS documents (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          path TEXT NOT NULL,
          size INTEGER NOT NULL,
          page_count INTEGER NOT NULL DEFAULT 0,
          embedding_status TEXT NOT NULL DEFAULT 'pending',
          chunk_count INTEGER DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        -- Document chunks table
        CREATE TABLE IF NOT EXISTS document_chunks (
          id TEXT PRIMARY KEY,
          document_id TEXT NOT NULL,
          content TEXT NOT NULL,
          page_number INTEGER NOT NULL,
          chunk_index INTEGER NOT NULL,
          metadata TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
        );

        -- Conversations table
        CREATE TABLE IF NOT EXISTS conversations (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          document_ids TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        -- Chat messages table
        CREATE TABLE IF NOT EXISTS chat_messages (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          sources TEXT,
          model TEXT,
          prompt_tokens INTEGER,
          completion_tokens INTEGER,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );

        -- Create indexes
        CREATE INDEX IF NOT EXISTS idx_chunks_document ON document_chunks(document_id);
        CREATE INDEX IF NOT EXISTS idx_messages_conversation ON chat_messages(conversation_id);
        CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(embedding_status);
      `);

      resolve();
    } catch (error) {
      reject(error);
    }
  });
}

// Document operations
export function insertDocument(doc: Document): void {
  const stmt = db.prepare(`
    INSERT INTO documents (id, name, path, size, page_count, embedding_status, chunk_count, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    doc.id,
    doc.name,
    doc.path,
    doc.size,
    doc.pageCount,
    doc.embeddingStatus,
    doc.chunkCount || 0,
    doc.createdAt,
    doc.updatedAt,
  );
}

export function updateDocument(id: string, updates: Partial<Document>): void {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.embeddingStatus !== undefined) {
    fields.push('embedding_status = ?');
    values.push(updates.embeddingStatus);
  }
  if (updates.chunkCount !== undefined) {
    fields.push('chunk_count = ?');
    values.push(updates.chunkCount);
  }
  if (updates.pageCount !== undefined) {
    fields.push('page_count = ?');
    values.push(updates.pageCount);
  }

  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  const stmt = db.prepare(
    `UPDATE documents SET ${fields.join(', ')} WHERE id = ?`,
  );
  stmt.run(...values);
}

export function getDocument(id: string): Document | null {
  const stmt = db.prepare('SELECT * FROM documents WHERE id = ?');
  const row = stmt.get(id) as Record<string, unknown> | undefined;
  return row ? mapRowToDocument(row) : null;
}

export function getAllDocuments(): Document[] {
  const stmt = db.prepare('SELECT * FROM documents ORDER BY created_at DESC');
  const rows = stmt.all() as Record<string, unknown>[];
  return rows.map(mapRowToDocument);
}

export function deleteDocument(id: string): void {
  const stmt = db.prepare('DELETE FROM documents WHERE id = ?');
  stmt.run(id);
}

function mapRowToDocument(row: Record<string, unknown>): Document {
  return {
    id: row.id as string,
    name: row.name as string,
    path: row.path as string,
    size: row.size as number,
    pageCount: row.page_count as number,
    embeddingStatus: row.embedding_status as Document['embeddingStatus'],
    chunkCount: row.chunk_count as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

// Chunk operations
export function insertChunks(chunks: DocumentChunk[]): void {
  const stmt = db.prepare(`
    INSERT INTO document_chunks (id, document_id, content, page_number, chunk_index, metadata)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertMany = db.transaction((chunks: DocumentChunk[]) => {
    for (const chunk of chunks) {
      stmt.run(
        chunk.id,
        chunk.documentId,
        chunk.content,
        chunk.pageNumber,
        chunk.chunkIndex,
        JSON.stringify(chunk.metadata),
      );
    }
  });

  insertMany(chunks);
}

export function getChunksByDocument(documentId: string): DocumentChunk[] {
  const stmt = db.prepare(
    'SELECT * FROM document_chunks WHERE document_id = ? ORDER BY chunk_index',
  );
  const rows = stmt.all(documentId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: row.id as string,
    documentId: row.document_id as string,
    content: row.content as string,
    pageNumber: row.page_number as number,
    chunkIndex: row.chunk_index as number,
    metadata: JSON.parse((row.metadata as string) || '{}'),
  }));
}

export function deleteChunksByDocument(documentId: string): void {
  const stmt = db.prepare('DELETE FROM document_chunks WHERE document_id = ?');
  stmt.run(documentId);
}

// Conversation operations
export function insertConversation(conv: Conversation): void {
  const stmt = db.prepare(`
    INSERT INTO conversations (id, title, document_ids, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  stmt.run(
    conv.id,
    conv.title,
    JSON.stringify(conv.documentIds),
    conv.createdAt,
    conv.updatedAt,
  );
}

export function updateConversation(
  id: string,
  updates: Partial<Conversation>,
): void {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.title !== undefined) {
    fields.push('title = ?');
    values.push(updates.title);
  }
  if (updates.documentIds !== undefined) {
    fields.push('document_ids = ?');
    values.push(JSON.stringify(updates.documentIds));
  }

  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  const stmt = db.prepare(
    `UPDATE conversations SET ${fields.join(', ')} WHERE id = ?`,
  );
  stmt.run(...values);
}

export function getConversation(id: string): Conversation | null {
  const stmt = db.prepare('SELECT * FROM conversations WHERE id = ?');
  const row = stmt.get(id) as Record<string, unknown> | undefined;
  return row ? mapRowToConversation(row) : null;
}

export function getAllConversations(): Conversation[] {
  const stmt = db.prepare(
    'SELECT * FROM conversations ORDER BY updated_at DESC',
  );
  const rows = stmt.all() as Record<string, unknown>[];
  return rows.map(mapRowToConversation);
}

export function deleteConversation(id: string): void {
  const stmt = db.prepare('DELETE FROM conversations WHERE id = ?');
  stmt.run(id);
}

function mapRowToConversation(row: Record<string, unknown>): Conversation {
  return {
    id: row.id as string,
    title: row.title as string,
    documentIds: JSON.parse(row.document_ids as string),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

// Message operations
export function insertMessage(msg: ChatMessage): void {
  const stmt = db.prepare(`
    INSERT INTO chat_messages (id, conversation_id, role, content, sources, model, prompt_tokens, completion_tokens, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    msg.id,
    msg.conversationId,
    msg.role,
    msg.content,
    msg.sources ? JSON.stringify(msg.sources) : null,
    msg.model || null,
    msg.tokens?.prompt || null,
    msg.tokens?.completion || null,
    msg.createdAt,
  );
}

export function getMessagesByConversation(
  conversationId: string,
): ChatMessage[] {
  const stmt = db.prepare(
    'SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY created_at',
  );
  const rows = stmt.all(conversationId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: row.id as string,
    conversationId: row.conversation_id as string,
    role: row.role as ChatMessage['role'],
    content: row.content as string,
    sources: row.sources ? JSON.parse(row.sources as string) : undefined,
    model: row.model as string | undefined,
    tokens: row.prompt_tokens
      ? {
          prompt: row.prompt_tokens as number,
          completion: row.completion_tokens as number,
        }
      : undefined,
    createdAt: row.created_at as string,
  }));
}

export function deleteMessagesByConversation(conversationId: string): void {
  const stmt = db.prepare(
    'DELETE FROM chat_messages WHERE conversation_id = ?',
  );
  stmt.run(conversationId);
}

export function getDatabase(): Database.Database {
  return db;
}
