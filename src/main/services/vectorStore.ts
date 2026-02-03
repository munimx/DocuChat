import { ChromaClient, Collection } from 'chromadb';
import { Pinecone, Index } from '@pinecone-database/pinecone';
import type {
  VectorDBConfig,
  SourceCitation,
  DocumentChunk,
} from '../../shared/types';
import { getDocument } from '../database/sqlite';
import { createEmbeddings } from './embeddingProvider';

let chromaClient: ChromaClient | null = null;
let chromaCollection: Collection | null = null;
let pineconeClient: Pinecone | null = null;
let pineconeIndex: Index | null = null;
let currentConfig: VectorDBConfig | null = null;

const COLLECTION_NAME = 'docuchat_documents';

export async function initVectorStore(config: VectorDBConfig): Promise<void> {
  currentConfig = config;

  if (config.provider === 'chromadb') {
    await initChromaDB(config.chromadb?.persistDirectory);
  } else if (config.provider === 'pinecone') {
    await initPinecone(config.pinecone!);
  }
}

async function initChromaDB(persistDirectory?: string): Promise<void> {
  try {
    // ChromaDB 1.x requires a running server or uses in-memory mode
    // For local persistent storage without a server, we use default localhost connection
    // Users can run: docker run -p 8000:8000 chromadb/chroma
    // Or use the ephemeral client for in-memory storage

    const chromaPath =
      persistDirectory && persistDirectory.startsWith('http')
        ? persistDirectory
        : 'http://localhost:8000';

    chromaClient = new ChromaClient({
      path: chromaPath,
    });

    // Get or create collection
    chromaCollection = await chromaClient.getOrCreateCollection({
      name: COLLECTION_NAME,
      metadata: {
        description: 'DocuChat document embeddings',
      },
    });

    console.log('ChromaDB initialized successfully');
  } catch (error) {
    console.error('Error initializing ChromaDB:', error);
    console.log(
      'ChromaDB connection failed. Please ensure ChromaDB server is running.',
    );
    console.log(
      'You can start it with: docker run -p 8000:8000 chromadb/chroma',
    );
    // Don't throw - allow the app to continue without vector store
    chromaClient = null;
    chromaCollection = null;
  }
}

async function initPinecone(config: {
  apiKey: string;
  environment: string;
  indexName: string;
}): Promise<void> {
  try {
    pineconeClient = new Pinecone({
      apiKey: config.apiKey,
    });

    pineconeIndex = pineconeClient.index(config.indexName);

    console.log('Pinecone initialized successfully');
  } catch (error) {
    console.error('Error initializing Pinecone:', error);
    throw error;
  }
}

export async function addDocumentToVectorStore(
  documentId: string,
  chunks: DocumentChunk[],
): Promise<void> {
  if (!currentConfig) {
    throw new Error('Vector store not initialized');
  }

  console.log(
    'addDocumentToVectorStore: Adding',
    chunks.length,
    'chunks for document:',
    documentId,
  );

  // Generate embeddings for all chunks
  const texts = chunks.map((c) => c.content);
  const embeddings = await createEmbeddings(texts);

  console.log(
    'addDocumentToVectorStore: Generated',
    embeddings.length,
    'embeddings',
  );

  if (currentConfig.provider === 'chromadb') {
    await addToChromaDB(documentId, chunks, embeddings);
    console.log('addDocumentToVectorStore: Added to ChromaDB successfully');
  } else if (currentConfig.provider === 'pinecone') {
    await addToPinecone(documentId, chunks, embeddings);
    console.log('addDocumentToVectorStore: Added to Pinecone successfully');
  }
}

async function addToChromaDB(
  documentId: string,
  chunks: DocumentChunk[],
  embeddings: number[][],
): Promise<void> {
  if (!chromaCollection) {
    throw new Error('ChromaDB collection not initialized');
  }

  await chromaCollection.add({
    ids: chunks.map((c) => c.id),
    embeddings: embeddings,
    documents: chunks.map((c) => c.content),
    metadatas: chunks.map((c) => ({
      documentId: c.documentId,
      pageNumber: c.pageNumber,
      chunkIndex: c.chunkIndex,
      ...c.metadata,
    })),
  });
}

async function addToPinecone(
  documentId: string,
  chunks: DocumentChunk[],
  embeddings: number[][],
): Promise<void> {
  if (!pineconeIndex) {
    throw new Error('Pinecone index not initialized');
  }

  const vectors = chunks.map((chunk, index) => ({
    id: chunk.id,
    values: embeddings[index],
    metadata: {
      documentId: chunk.documentId,
      content: chunk.content,
      pageNumber: chunk.pageNumber,
      chunkIndex: chunk.chunkIndex,
      ...(chunk.metadata as Record<string, string | number | boolean>),
    },
  }));

  // Upsert in batches of 100
  const batchSize = 100;
  for (let i = 0; i < vectors.length; i += batchSize) {
    const batch = vectors.slice(i, i + batchSize);
    await pineconeIndex.upsert(batch);
  }
}

export async function queryVectorStore(
  query: string,
  documentIds: string[],
  topK: number = 5,
): Promise<SourceCitation[]> {
  if (!currentConfig) {
    console.log('queryVectorStore: Vector store not initialized');
    throw new Error('Vector store not initialized');
  }

  console.log('queryVectorStore: Querying with documentIds:', documentIds);
  console.log('queryVectorStore: Provider:', currentConfig.provider);

  // Generate embedding for query
  const [queryEmbedding] = await createEmbeddings([query]);
  console.log(
    'queryVectorStore: Generated query embedding, length:',
    queryEmbedding.length,
  );

  if (currentConfig.provider === 'chromadb') {
    return await queryChromaDB(queryEmbedding, documentIds, topK);
  } else if (currentConfig.provider === 'pinecone') {
    return await queryPinecone(queryEmbedding, documentIds, topK);
  }

  return [];
}

async function queryChromaDB(
  queryEmbedding: number[],
  documentIds: string[],
  topK: number,
): Promise<SourceCitation[]> {
  if (!chromaCollection) {
    console.log('queryChromaDB: Collection not initialized');
    throw new Error('ChromaDB collection not initialized');
  }

  console.log('queryChromaDB: Querying collection with topK:', topK);
  console.log('queryChromaDB: documentIds filter:', documentIds);

  const whereFilter =
    documentIds.length > 0 ? { documentId: { $in: documentIds } } : undefined;

  console.log('queryChromaDB: whereFilter:', JSON.stringify(whereFilter));

  const results = await chromaCollection.query({
    queryEmbeddings: [queryEmbedding],
    nResults: topK,
    where: whereFilter as Record<string, unknown>,
  });

  console.log(
    'queryChromaDB: Raw results documents count:',
    results.documents?.[0]?.length || 0,
  );
  console.log(
    'queryChromaDB: Raw results metadatas count:',
    results.metadatas?.[0]?.length || 0,
  );
  console.log('queryChromaDB: Raw results ids:', results.ids?.[0]);
  console.log('queryChromaDB: Raw distances:', results.distances?.[0]);

  if (!results.documents[0] || !results.metadatas[0]) {
    console.log('queryChromaDB: No results found');
    return [];
  }

  const citations = results.documents[0].map((content, index) => {
    const metadata = results.metadatas[0][index] as Record<string, unknown>;
    const distance = results.distances?.[0]?.[index] || 0;
    const document = getDocument(metadata.documentId as string);

    // ChromaDB uses L2 (Euclidean) distance by default
    // Convert to similarity score: use 1 / (1 + distance) which gives 0-1 range
    // Lower distance = higher similarity (closer to 1)
    const relevanceScore = 1 / (1 + distance);
    console.log(
      `queryChromaDB: Result ${index}: distance=${distance}, relevanceScore=${relevanceScore}`,
    );

    return {
      documentId: metadata.documentId as string,
      documentName:
        document?.name || (metadata.documentName as string) || 'Unknown',
      pageNumber: metadata.pageNumber as number,
      content: content || '',
      relevanceScore,
    };
  });

  console.log('queryChromaDB: Returning', citations.length, 'citations');
  return citations;
}

async function queryPinecone(
  queryEmbedding: number[],
  documentIds: string[],
  topK: number,
): Promise<SourceCitation[]> {
  if (!pineconeIndex) {
    throw new Error('Pinecone index not initialized');
  }

  const filter =
    documentIds.length > 0 ? { documentId: { $in: documentIds } } : undefined;

  const results = await pineconeIndex.query({
    vector: queryEmbedding,
    topK,
    filter,
    includeMetadata: true,
  });

  return results.matches.map((match) => {
    const metadata = match.metadata as Record<string, unknown>;
    const document = getDocument(metadata.documentId as string);

    return {
      documentId: metadata.documentId as string,
      documentName:
        document?.name || (metadata.documentName as string) || 'Unknown',
      pageNumber: metadata.pageNumber as number,
      content: metadata.content as string,
      relevanceScore: match.score || 0,
    };
  });
}

export async function deleteDocumentFromVectorStore(
  documentId: string,
): Promise<void> {
  if (!currentConfig) {
    throw new Error('Vector store not initialized');
  }

  if (currentConfig.provider === 'chromadb') {
    await deleteFromChromaDB(documentId);
  } else if (currentConfig.provider === 'pinecone') {
    await deleteFromPinecone(documentId);
  }
}

async function deleteFromChromaDB(documentId: string): Promise<void> {
  if (!chromaCollection) {
    throw new Error('ChromaDB collection not initialized');
  }

  await chromaCollection.delete({
    where: { documentId },
  });
}

async function deleteFromPinecone(documentId: string): Promise<void> {
  if (!pineconeIndex) {
    throw new Error('Pinecone index not initialized');
  }

  await pineconeIndex.deleteMany({
    filter: { documentId },
  });
}

export async function getVectorStoreStatus(): Promise<boolean> {
  if (!currentConfig) {
    return false;
  }

  try {
    if (currentConfig.provider === 'chromadb') {
      return chromaCollection !== null;
    } else if (currentConfig.provider === 'pinecone') {
      if (pineconeIndex) {
        await pineconeIndex.describeIndexStats();
        return true;
      }
    }
  } catch (error) {
    console.error('Vector store status check failed:', error);
  }

  return false;
}
