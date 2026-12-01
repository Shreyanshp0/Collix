import { ValidationError } from '../../utils/AppError.js';
import { AI_CONFIG } from '../../config/ai.config.js';
import GLOBAL_SYSTEM_PROMPT from './prompts/global.prompt.js';
import promptBudgetManager from './promptBudgetManager.js';

export const PROMPT_VERSION = AI_CONFIG.promptVersion || 'v1.0';

export function createPromptBuilder({
  promptVersion = PROMPT_VERSION,
  budgetManager = promptBudgetManager,
} = {}) {
  /**
   * Formats chat history with smart summarization header if truncated
   */
  function formatRecentConversation(messages = [], wasSummarized = false) {
    if (!Array.isArray(messages) || messages.length === 0) {
      return 'No recent conversation history available.';
    }

    const lines = [];
    if (wasSummarized) {
      lines.push('[Earlier conversation context was summarized for context budget management]');
    }

    messages.forEach((msg) => {
      const senderName =
        msg.sender?.name || msg.sender?.username || (msg.type === 'ai' ? 'Nexus AI' : 'User');
      const content = msg.message || '';
      lines.push(`${senderName}: ${content}`);
    });

    return lines.join('\n');
  }

  /**
   * Formats RAG chunks into structured source references
   */
  function formatSemanticContext(retrievedChunks = []) {
    if (!Array.isArray(retrievedChunks) || retrievedChunks.length === 0) {
      return 'No relevant document or past message context found.';
    }
    return retrievedChunks
      .map((chunk, idx) => {
        const sourceLabel = chunk.metadata?.filename
          ? `Document: ${chunk.metadata.filename}${chunk.metadata.page ? `, Page ${chunk.metadata.page}` : ''}`
          : `Message ID: ${chunk.metadata?.sourceId || 'chat'}`;
        return `[Source ${idx + 1} | ${sourceLabel}]\n${chunk.text}`;
      })
      .join('\n\n');
  }

  function buildPrompt({
    question,
    retrievedContext = [],
    recentMessages = [],
    groupName = '',
    workspacePrompt = '',
    modelName = AI_CONFIG.model,
  } = {}) {
    if (typeof question !== 'string' || !question.trim()) {
      throw new ValidationError('A user question is required to build a prompt');
    }

    // 1. Perform targeted token budgeting & diversity filtering via PromptBudgetManager
    const systemPromptSections = [GLOBAL_SYSTEM_PROMPT];
    if (groupName) {
      systemPromptSections.push(`Active Group Workspace: "${groupName}"`);
    }
    if (workspacePrompt && workspacePrompt.trim()) {
      systemPromptSections.push(workspacePrompt.trim());
    }
    const systemPrompt = systemPromptSections.join('\n\n');

    const budgetResult = budgetManager.trimToBudget({
      systemPrompt,
      workspacePrompt,
      recentMessages,
      ragChunks: retrievedContext,
      question: question.trim(),
      modelName,
    });

    const finalChunks = budgetResult.trimmedChunks;
    const finalMessages = budgetResult.trimmedMessages;
    const wasSummarized = recentMessages.length > finalMessages.length;

    const formattedHistory = formatRecentConversation(finalMessages, wasSummarized);
    const formattedContext = formatSemanticContext(finalChunks);

    const userPromptParts = [
      'Recent conversation:',
      formattedHistory,
      '',
      'Relevant context from group documents and past discussion:',
      formattedContext,
      '',
      `Question: ${question.trim()}`,
    ];

    if (budgetResult.wasTrimmed) {
      userPromptParts.push(
        '',
        '[Note: Response context was prioritized for relevance within context window limits]'
      );
    }

    const userPrompt = userPromptParts.join('\n');

    // 2. Exact token breakdown calculation for logging & metrics
    const tokenBreakdown = budgetManager.measurePromptTokens({
      systemPrompt,
      workspacePrompt,
      chatHistoryText: formattedHistory,
      ragContextText: formattedContext,
      userPrompt: question.trim(),
    });

    return {
      systemPrompt,
      userPrompt,
      fullPrompt: `${systemPrompt}\n\n${userPrompt}`,
      promptVersion,
      tokenBreakdown,
      modelLimits: budgetResult.modelLimits,
      wasTrimmed: budgetResult.wasTrimmed,
      finalChunks,
    };
  }

  return { buildPrompt, promptVersion };
}

const promptBuilder = createPromptBuilder();
export default promptBuilder;
