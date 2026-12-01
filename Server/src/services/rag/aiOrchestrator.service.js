import messageService from '../message.services.js';
import Group from '../../models/Group.js';
import { toMessageDto } from '../../mappers/message.mapper.js';
import { DependencyError, ValidationError } from '../../utils/AppError.js';
import defaultLogger, { assertLogger } from '../../utils/logger.js';
import { AI_CONFIG } from '../../config/ai.config.js';
import { getIO } from '../../socket/index.js';
import eventBus from '../eventBus.service.js';

const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');

async function parseSseStream(response, onEvent) {
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let finalData = null;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });

		const frames = buffer.split('\n\n');
		buffer = frames.pop() || '';

		for (const frame of frames) {
			let eventName = 'message';
			let dataStr = '';
			for (const line of frame.split('\n')) {
				if (line.startsWith('event:')) eventName = line.slice(6).trim();
				else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
			}
			if (!dataStr) continue;
			const payload = JSON.parse(dataStr);

			if (eventName === 'thinking') onEvent('ai:thinking', payload);
			else if (eventName === 'delta') onEvent('ai:delta', payload);
			else if (eventName === 'complete') finalData = payload;
			else if (eventName === 'error') throw new DependencyError(payload.message || 'AI streaming failed');
		}
	}

	if (!finalData) throw new DependencyError('AI stream ended without completion payload');
	return finalData;
}

export function createAiOrchestrator({
	messages = messageService,
	logger = defaultLogger,
} = {}) {
	assertLogger(logger);

	async function ask({ groupId, question, userId, options = {}, onEvent } = {}) {
		const startTime = Date.now();

		function emitEvent(event, data) {
			if (typeof onEvent === 'function') {
				try {
					onEvent({ event, data });
				} catch (err) {
					logger.error('Error in AI orchestrator event listener', { error: err });
				}
			}
		}

		if (!groupId) throw new ValidationError('Group ID is required');
		if (!question || typeof question !== 'string' || !question.trim()) {
			throw new ValidationError('Question content is required');
		}
		if (!userId) throw new ValidationError('Authenticated user ID is required');

		await messages.requireMembership(groupId, userId);

		try {
			const group = await Group.findById(groupId).select('name promptTemplate').populate('promptTemplate').lean();
			const recentLimit = options.recentMessagesLimit || AI_CONFIG.retrieval.recentMessagesLimit;
			const recentMessages = await messages.getRecentConversation({ groupId, limit: recentLimit });

			const payload = {
				groupId: groupId.toString(),
				question: question.trim(),
				groupName: group?.name || '',
				workspacePrompt: group?.promptTemplate?.compiledPrompt || '',
				recentMessages: recentMessages.map((m) => ({
					senderName: m.sender?.name || m.sender?.username || (m.type === 'ai' ? 'Nexus AI' : 'User'),
					type: m.type,
					message: m.message || '',
				})),
				stream: Boolean(options.stream),
				options,
			};

			const resp = await fetch(`${AI_SERVICE_URL}/ask`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload),
				signal: AbortSignal.timeout(AI_CONFIG.timeoutMs),
			});

			if (!resp.ok) {
				const errText = await resp.text();
				throw new DependencyError(`AI service error (${resp.status}): ${errText}`);
			}

			const aiResult = payload.stream
				? await parseSseStream(resp, (ev, data) => emitEvent(ev, { ...data, groupId }))
				: await resp.json();

			const processingTime = Date.now() - startTime;
			const confidence = aiResult.confidence || { level: 'LOW', score: 0 };
			const sources = aiResult.sources || [];
			const trimmed = Boolean(aiResult.contextTrimmed) || (aiResult.retryAttempts || 0) > 0;

			const aiMetadata = {
				provider: aiResult.provider || 'groq',
				model: aiResult.model || options.model || AI_CONFIG.model,
				displayName: options.assistantName || AI_CONFIG.identity.displayName || 'Nexus AI',
				promptVersion: aiResult.promptVersion || AI_CONFIG.promptVersion,
				confidence,
				citations: sources,
				sources,
				ai: true,
				processingTime,
				retryAttempts: aiResult.retryAttempts || 0,
				contextTrimmed: trimmed,
				trimmedNote: trimmed
					? 'For this response, recent conversation and top document excerpts were prioritized to stay within context limits.'
					: null,
				usage: aiResult.usage || {},
			};

			const savedMessage = await messages.createMessage({
				groupId,
				senderId: null,
				message: aiResult.answer,
				type: 'ai',
				aiMetadata,
			});

			const messageDto = toMessageDto(savedMessage, {
				author: {
					id: 'nexus_ai',
					_id: 'nexus_ai',
					name: 'Nexus AI',
					username: 'nexus_ai',
					type: 'ai',
					status: 'online',
				},
			});

			const io = getIO();
			if (io) io.to(groupId).emit('new-message', messageDto);

			eventBus.publish('AI_RESPONSE_READY', {
				groupId,
				askedBy: userId,
				messageId: savedMessage._id.toString(),
			});
			emitEvent('new-message', messageDto);
			emitEvent('ai:complete', {
				message: messageDto,
				answer: aiResult.answer,
				confidence,
				sources,
				groupId,
			});

			return {
				message: messageDto,
				answer: aiResult.answer,
				confidence,
				sources,
				aiMetadata,
			};
		} catch (error) {
			logger.error('AI Orchestration failed', { error, groupId, userId });
			emitEvent('ai:error', {
				error: { code: error.code || 'AI_ORCHESTRATION_ERROR', message: error.message },
				groupId,
			});
			throw error;
		}
	}

	return { ask };
}

const aiOrchestrator = createAiOrchestrator();
export default aiOrchestrator;
