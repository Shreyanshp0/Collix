import crypto from 'node:crypto';
import PromptTemplate from '../../models/PromptTemplate.js';
import defaultLogger from '../../utils/logger.js';
import { AI_CONFIG } from '../../config/ai.config.js';

const AI_SERVICE_URL = AI_CONFIG.serviceUrl;

export function computeFingerprint(aiConfig = {}) {
	const normalized = {
		workspaceDomain: (aiConfig.workspaceDomain || 'general').trim().toLowerCase(),
		persona: (aiConfig.persona || 'mentor').trim().toLowerCase(),
		responseStyle: (aiConfig.responseStyle || 'balanced').trim().toLowerCase(),
		defaultMode: (aiConfig.defaultMode || 'hybrid').trim().toLowerCase(),
		creativity: (aiConfig.creativity || 'medium').trim().toLowerCase(),
		additionalInstructions: (aiConfig.additionalInstructions || '').trim(),
		capabilities: aiConfig.capabilities || {},
		metadata: aiConfig.metadata || {},
	};

	const jsonString = JSON.stringify(normalized, Object.keys(normalized).sort());
	return crypto.createHash('sha256').update(jsonString).digest('hex');
}

const promptMemoryCache = new Map();

export async function getOrCreateWorkspacePrompt(aiConfig = {}, logger = defaultLogger) {
	const fingerprint = computeFingerprint(aiConfig);

	if (promptMemoryCache.has(fingerprint)) {
		return promptMemoryCache.get(fingerprint);
	}

	const existingTemplate = await PromptTemplate.findOne({ fingerprint });
	if (existingTemplate) {
		existingTemplate.usageCount += 1;
		void existingTemplate.save().catch(() => {});
		promptMemoryCache.set(fingerprint, existingTemplate);
		return existingTemplate;
	}

	let behavior = {
		identity: `Workspace Assistant specializing in ${aiConfig.workspaceDomain || 'General Collaboration'} as a ${aiConfig.persona || 'Mentor'}.`,
		expertise: [aiConfig.workspaceDomain || 'General', aiConfig.persona || 'Assistant'],
		tone: 'Professional & Collaborative',
		responseStyle: aiConfig.responseStyle || 'Balanced',
		rules: ['Focus on domain best practices', 'Provide actionable insights'],
		customInstructions: aiConfig.additionalInstructions || '',
	};
	let compiledPrompt = `${behavior.identity}\nTone: ${behavior.tone}`;
	let generator = { provider: 'groq', model: 'llama-3.1-8b-instant', version: '2026-08' };

	try {
		const resp = await fetch(`${AI_SERVICE_URL}/workspace-prompt`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-AI-Service-Token': process.env.AI_SERVICE_TOKEN || '',
			},
			body: JSON.stringify({ aiConfiguration: aiConfig }),
			signal: AbortSignal.timeout(AI_CONFIG.timeoutMs),
		});
		if (resp.ok) {
			const data = await resp.json();
			behavior = data.behavior || behavior;
			compiledPrompt = data.compiledPrompt || compiledPrompt;
			generator = data.generator || generator;
		}
	} catch (err) {
		logger.warn('Failed to fetch workspace prompt from AI service, using fallback', { error: err.message });
	}

	const newTemplate = await PromptTemplate.create({
		fingerprint,
		preferences: aiConfig,
		behavior,
		compiledPrompt,
		generator,
		promptVersion: 1,
		usageCount: 1,
	});

	promptMemoryCache.set(fingerprint, newTemplate);
	return newTemplate;
}

export default {
	computeFingerprint,
	getOrCreateWorkspacePrompt,
};
