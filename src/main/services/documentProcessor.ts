import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import pdfParse from 'pdf-parse';
import type { Document, DocumentChunk } from '../../shared/types';
import { insertChunks, updateDocument } from '../database/sqlite';
import { addDocumentToVectorStore } from './vectorStore';

interface ProcessProgress {
  (progress: number, status: string): void;
}

export async function processDocument(
  document: Document,
  onProgress: ProcessProgress,
): Promise<void> {
  try {
    onProgress(5, 'Reading PDF file...');

    // Read PDF file
    const dataBuffer = fs.readFileSync(document.path);
    const pdfData = await pdfParse(dataBuffer);

    onProgress(20, 'Extracting text...');

    // Update page count
    updateDocument(document.id, { pageCount: pdfData.numpages });

    // Extract text with page information
    const pages = extractPagesFromPDF(pdfData);

    onProgress(40, 'Chunking text...');

    // Chunk the text
    const chunks = chunkPages(document.id, document.name, pages);

    onProgress(60, 'Saving chunks...');

    // Save chunks to database
    insertChunks(chunks);

    // Update chunk count
    updateDocument(document.id, { chunkCount: chunks.length });

    onProgress(80, 'Generating embeddings...');

    // Add to vector store
    await addDocumentToVectorStore(document.id, chunks);

    onProgress(100, 'Processing complete');
  } catch (error) {
    console.error('Error processing document:', error);
    throw error;
  }
}

interface PageContent {
  pageNumber: number;
  content: string;
}

function extractPagesFromPDF(pdfData: pdfParse.Result): PageContent[] {
  // pdf-parse doesn't provide per-page content directly
  // We'll split by form feed or estimate based on total content
  const text = pdfData.text;
  const numPages = pdfData.numpages;

  // Try to split by form feed character (page break)
  const pagesByFormFeed = text.split('\f').filter((p: string) => p.trim());

  if (pagesByFormFeed.length === numPages) {
    return pagesByFormFeed.map((content: string, index: number) => ({
      pageNumber: index + 1,
      content: content.trim(),
    }));
  }

  // If form feed splitting doesn't match, distribute evenly
  const avgCharsPerPage = Math.ceil(text.length / numPages);
  const pages: PageContent[] = [];

  for (let i = 0; i < numPages; i++) {
    const start = i * avgCharsPerPage;
    const end = Math.min((i + 1) * avgCharsPerPage, text.length);
    const content = text.slice(start, end).trim();

    if (content) {
      pages.push({
        pageNumber: i + 1,
        content,
      });
    }
  }

  return pages;
}

function chunkPages(
  documentId: string,
  documentName: string,
  pages: PageContent[],
  chunkSize: number = 1000,
  chunkOverlap: number = 200,
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let globalChunkIndex = 0;

  for (const page of pages) {
    const pageChunks = chunkText(page.content, chunkSize, chunkOverlap);

    for (const chunkContent of pageChunks) {
      chunks.push({
        id: uuidv4(),
        documentId,
        content: chunkContent,
        pageNumber: page.pageNumber,
        chunkIndex: globalChunkIndex,
        metadata: {
          documentName,
          pageNumber: page.pageNumber,
          chunkIndex: globalChunkIndex,
        },
      });
      globalChunkIndex++;
    }
  }

  return chunks;
}

function chunkText(text: string, chunkSize: number, overlap: number): string[] {
  const chunks: string[] = [];
  const sentences = splitIntoSentences(text);

  let currentChunk = '';
  let overlapBuffer = '';

  for (const sentence of sentences) {
    // If adding this sentence exceeds chunk size
    if (
      currentChunk.length + sentence.length > chunkSize &&
      currentChunk.length > 0
    ) {
      chunks.push(currentChunk.trim());

      // Create overlap from the end of current chunk
      overlapBuffer = getOverlapText(currentChunk, overlap);
      currentChunk = overlapBuffer + sentence;
    } else {
      currentChunk += sentence;
    }
  }

  // Don't forget the last chunk
  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

function splitIntoSentences(text: string): string[] {
  // Split by sentence-ending punctuation followed by space or newline
  const sentenceRegex = /([^.!?]*[.!?]+[\s\n]*)/g;
  const matches = text.match(sentenceRegex);

  if (!matches) {
    return [text];
  }

  return matches;
}

function getOverlapText(text: string, overlapSize: number): string {
  if (text.length <= overlapSize) {
    return text;
  }

  // Try to break at a sentence boundary within the overlap region
  const overlapRegion = text.slice(-overlapSize);
  const sentenceStart = overlapRegion.search(/[.!?]\s/);

  if (sentenceStart !== -1 && sentenceStart < overlapRegion.length - 10) {
    return overlapRegion.slice(sentenceStart + 2);
  }

  // Fall back to word boundary
  const wordStart = overlapRegion.search(/\s/);
  if (wordStart !== -1) {
    return overlapRegion.slice(wordStart + 1);
  }

  return overlapRegion;
}

export { chunkText, splitIntoSentences };
