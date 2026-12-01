import { getEncoding } from 'js-tiktoken';
import defaultLogger from './logger.js';

let encoder = null;
try {
  encoder = getEncoding('cl100k_base');
} catch (err) {
  defaultLogger.warn('Failed to initialize js-tiktoken cl100k_base encoder, using subword BPE fallback', {
    error: err.message,
  });
}

/**
 * Accurately counts tokens in text using BPE tokenizer.
 * Handles Markdown, code, JSON, tables, unicode, and multi-language text.
 */
export function countTokens(text) {
  if (!text || typeof text !== 'string') return 0;
  if (encoder) {
    try {
      return encoder.encode(text).length;
    } catch {
      // Fallback if encoding fails on unexpected binary bytes
    }
  }
  // Subword BPE fallback estimator (~3.7 chars per token)
  return Math.ceil(text.length / 3.7);
}

/**
 * Truncates text accurately to maxTokens using BPE tokenizer.
 */
export function truncateToTokens(text, maxTokens) {
  if (!text || typeof text !== 'string') return '';
  if (maxTokens <= 0) return '';
  const currentCount = countTokens(text);
  if (currentCount <= maxTokens) return text;

  if (encoder) {
    try {
      const tokens = encoder.encode(text);
      const truncatedTokens = tokens.slice(0, maxTokens);
      return encoder.decode(truncatedTokens);
    } catch {
      // Fallback
    }
  }

  const charLimit = Math.floor(maxTokens * 3.7);
  return text.slice(0, charLimit);
}
