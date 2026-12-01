import { countTokens, truncateToTokens } from '../../utils/tokenizer.js';
import defaultLogger from '../../utils/logger.js';
import { AI_CONFIG } from '../../config/ai.config.js';

export const MODEL_LIMITS = Object.freeze({
  'llama-3.1-8b-instant': {
    contextWindow: 8192,
    reserveOutputTokens: 1024,
    maxPromptTokens: 7168,
  },
  'llama-3.3-70b-versatile': {
    contextWindow: 32768,
    reserveOutputTokens: 2048,
    maxPromptTokens: 30720,
  },
  'llama3-8b-8192': {
    contextWindow: 8192,
    reserveOutputTokens: 1024,
    maxPromptTokens: 7168,
  },
  'llama3-70b-8192': {
    contextWindow: 8192,
    reserveOutputTokens: 1024,
    maxPromptTokens: 7168,
  },
  'mixtral-8x7b-32768': {
    contextWindow: 32768,
    reserveOutputTokens: 2048,
    maxPromptTokens: 30720,
  },
  default: {
    contextWindow: 8192,
    reserveOutputTokens: 1024,
    maxPromptTokens: 7168,
  },
});

export function getModelLimits(modelName = AI_CONFIG.model) {
  const normModel = (modelName || '').toLowerCase();
  return (
    MODEL_LIMITS[normModel] ||
    MODEL_LIMITS[AI_CONFIG.model] ||
    MODEL_LIMITS.default
  );
}

export function createPromptBudgetManager({ logger = defaultLogger } = {}) {
  /**
   * Calculate exact token breakdown of all prompt sections
   */
  function measurePromptTokens({
    systemPrompt = '',
    workspacePrompt = '',
    personaPrompt = '',
    chatHistoryText = '',
    ragContextText = '',
    userPrompt = '',
  } = {}) {
    const systemTokens = countTokens(systemPrompt);
    const workspaceTokens = countTokens(workspacePrompt);
    const personaTokens = countTokens(personaPrompt);
    const chatHistoryTokens = countTokens(chatHistoryText);
    const ragContextTokens = countTokens(ragContextText);
    const userPromptTokens = countTokens(userPrompt);

    const totalEstimated =
      systemTokens +
      workspaceTokens +
      personaTokens +
      chatHistoryTokens +
      ragContextTokens +
      userPromptTokens;

    return {
      systemTokens,
      workspaceTokens,
      personaTokens,
      chatHistoryTokens,
      ragContextTokens,
      userPromptTokens,
      totalEstimated,
    };
  }

  /**
   * Log token breakdown statistics using structured logger in development/debug
   */
  function logPromptStatistics(breakdown, { modelName, maxPromptTokens } = {}) {
    logger.info('AI Request Token Statistics', {
      modelName: modelName || AI_CONFIG.model,
      maxPromptTokens,
      systemPrompt: `${breakdown.systemTokens} tokens`,
      workspacePrompt: `${breakdown.workspaceTokens} tokens`,
      chatHistory: `${breakdown.chatHistoryTokens} tokens`,
      retrievedContext: `${breakdown.ragContextTokens} tokens`,
      userPrompt: `${breakdown.userPromptTokens} tokens`,
      estimatedTotal: `${breakdown.totalEstimated} tokens`,
    });
  }

  /**
   * Deduplicate RAG chunks by token overlap & semantic uniqueness
   */
  function filterDiverseChunks(chunks = [], { maxChunks = 4, maxTokensPerChunk = 400 } = {}) {
    if (!Array.isArray(chunks) || chunks.length === 0) return [];

    const selected = [];
    const seenContents = new Set();

    for (const chunk of chunks) {
      if (selected.length >= maxChunks) break;
      const rawText = (chunk.text || chunk.content || '').trim();
      if (!rawText) continue;

      // Exact or near-duplicate content check (first 80 chars normalized)
      const normalizedKey = rawText.slice(0, 80).toLowerCase().replace(/\s+/g, ' ');
      if (seenContents.has(normalizedKey)) continue;

      seenContents.add(normalizedKey);

      // Truncate individual oversized chunk
      const truncatedText = truncateToTokens(rawText, maxTokensPerChunk);
      selected.push({
        ...chunk,
        text: truncatedText,
      });
    }

    return selected;
  }

  /**
   * Targeted Token Trimming:
   * If total estimated tokens exceed maxPromptTokens, calculate exact excess and trim
   * in priority order: Old Chat History -> Lowest-diversity RAG chunks -> Chunk excerpts.
   * NEVER trim: Current user question, core system prompt, or workspace persona.
   */
  function trimToBudget({
    systemPrompt = '',
    workspacePrompt = '',
    recentMessages = [],
    ragChunks = [],
    question = '',
    modelName = AI_CONFIG.model,
  }) {
    const limits = getModelLimits(modelName);
    const maxPromptTokens = limits.maxPromptTokens;

    let activeChunks = filterDiverseChunks(ragChunks, {
      maxChunks: AI_CONFIG.retrieval.contextChunkLimit || 4,
      maxTokensPerChunk: 400,
    });
    let activeMessages = [...recentMessages];

    // Helper to estimate full compiled prompt tokens
    function getFullEstimate() {
      const sysTokens = countTokens(systemPrompt) + countTokens(workspacePrompt);
      const ragText = activeChunks.map((c) => c.text || '').join('\n\n');
      const histText = activeMessages
        .map((m) => `${m.sender?.name || 'User'}: ${m.message || ''}`)
        .join('\n');
      const qTokens = countTokens(question);

      return {
        sysTokens,
        ragTokens: countTokens(ragText),
        histTokens: countTokens(histText),
        userTokens: qTokens,
        total: sysTokens + countTokens(ragText) + countTokens(histText) + qTokens,
      };
    }

    let estimate = getFullEstimate();

    // 1. If exceeding budget, trim oldest chat messages first
    if (estimate.total > maxPromptTokens && activeMessages.length > 2) {
      const excess = estimate.total - maxPromptTokens;
      let trimmedHistoryTokens = 0;

      while (activeMessages.length > 2 && trimmedHistoryTokens < excess + 50) {
        const removed = activeMessages.shift(); // remove oldest
        trimmedHistoryTokens += countTokens(`${removed.sender?.name || 'User'}: ${removed.message || ''}`);
      }
      estimate = getFullEstimate();
    }

    // 2. If still exceeding budget, trim lowest-similarity RAG chunks
    if (estimate.total > maxPromptTokens && activeChunks.length > 1) {
      const excess = estimate.total - maxPromptTokens;
      let trimmedRagTokens = 0;

      while (activeChunks.length > 1 && trimmedRagTokens < excess + 50) {
        const removed = activeChunks.pop(); // remove lowest ranked chunk
        trimmedRagTokens += countTokens(removed.text || '');
      }
      estimate = getFullEstimate();
    }

    // 3. If still exceeding budget, truncate remaining RAG chunks further
    if (estimate.total > maxPromptTokens && activeChunks.length > 0) {
      const excess = estimate.total - maxPromptTokens;
      const targetChunkTokens = Math.max(100, 300 - Math.ceil(excess / activeChunks.length));

      activeChunks = activeChunks.map((c) => ({
        ...c,
        text: truncateToTokens(c.text || '', targetChunkTokens),
      }));
      estimate = getFullEstimate();
    }

    const wasTrimmed = estimate.total < (countTokens(systemPrompt) + countTokens(workspacePrompt) + countTokens(question) + countTokens(ragChunks.map(c => c.text).join(' ')) + countTokens(recentMessages.map(m => m.message).join(' ')));

    return {
      trimmedChunks: activeChunks,
      trimmedMessages: activeMessages,
      wasTrimmed,
      finalEstimate: estimate,
      modelLimits: limits,
    };
  }

  return {
    getModelLimits,
    measurePromptTokens,
    logPromptStatistics,
    filterDiverseChunks,
    trimToBudget,
  };
}

const promptBudgetManager = createPromptBudgetManager();
export default promptBudgetManager;
