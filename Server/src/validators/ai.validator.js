import { ValidationError } from '../utils/AppError.js';

// The client may only choose streaming and a correlation id; model and limits are server-side.
export function validateAiClientOptions({ stream, requestId } = {}) {
	if (stream !== undefined && typeof stream !== 'boolean') throw new ValidationError('stream must be a boolean');
	if (requestId !== undefined && (typeof requestId !== 'string' || requestId.length > 64)) {
		throw new ValidationError('requestId must be a string of at most 64 characters');
	}
	return { stream, requestId };
}

export function validateAiAskBody(body) {
	if (!body || typeof body !== 'object') throw new ValidationError('Request body must be an object');
	if (!body.groupId) throw new ValidationError('groupId is required');
	if (!body.question || typeof body.question !== 'string' || !body.question.trim()) {
		throw new ValidationError('question string is required');
	}
	return { groupId: body.groupId, question: body.question, ...validateAiClientOptions(body) };
}
