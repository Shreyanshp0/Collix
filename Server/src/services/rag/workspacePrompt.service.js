import crypto from 'node:crypto';
import PromptTemplate from '../../models/PromptTemplate.js';
import defaultLogger from '../../utils/logger.js';

const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');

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

	const sortKeys = (value) => {
		if (Array.isArray(value)) return value.map(sortKeys);
		if (value && typeof value === 'object') {
			return Object.fromEntries(
				Object.keys(value).sort().map((key) => [key, sortKeys(value[key])])
			);
		}
		return value;
	};
	const jsonString = JSON.stringify(sortKeys(normalized));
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
	let generator = { provider: 'groq', model: 'openai/gpt-oss-20b', version: '2026-12' };

	try {
		const resp = await fetch(`${AI_SERVICE_URL}/workspace-prompt`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-AI-Service-Token': process.env.AI_SERVICE_TOKEN || '',
			},
			body: JSON.stringify({ aiConfiguration: aiConfig }),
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
