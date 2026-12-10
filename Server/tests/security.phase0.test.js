import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Group from '../src/models/Group.js';
import GroupMember from '../src/models/GroupMember.js';
import Message from '../src/models/Message.js';
import { AI_CONFIG } from '../src/config/ai.config.js';
import { createMessageService } from '../src/services/message.services.js';
import { createGroupService } from '../src/services/group.service.js';
import { createAiOrchestrator } from '../src/services/rag/aiOrchestrator.service.js';
import { registerChatSocketHandlers } from '../src/socket/chat.socket.js';
import { validateUserMessageBody } from '../src/validators/message.validator.js';
import { validateAddMemberInput } from '../src/validators/group.validator.js';
import { validateAiAskBody } from '../src/validators/ai.validator.js';
import { SOCKET_EVENTS } from '../src/utils/socket.utils.js';

const silentLogger = { info() {}, warn() {}, error() {}, debug() {} };
const groupId = new mongoose.Types.ObjectId().toString();
const userId = new mongoose.Types.ObjectId().toString();

function stub(target, key, value) {
	const original = target[key];
	target[key] = value;
	return () => { target[key] = original; };
}

// 0.1 Fake AI messages
test('non-member posting type "ai" is rejected with 403 before any validation', async () => {
	const restore = stub(GroupMember, 'exists', async () => null);
	try {
		const service = createMessageService({ logger: silentLogger });
		await assert.rejects(
			service.createUserMessage({ groupId, senderId: userId, message: 'fake', type: 'ai' }),
			(error) => error.statusCode === 403,
		);
	} finally { restore(); }
});

test('member posting type "ai" or "system" gets 400', async () => {
	const restore = stub(GroupMember, 'exists', async () => ({ _id: 'm' }));
	try {
		const service = createMessageService({ logger: silentLogger });
		for (const type of ['ai', 'system']) {
			await assert.rejects(
				service.createUserMessage({ groupId, senderId: userId, message: 'fake', type }),
				(error) => error.statusCode === 400,
			);
		}
	} finally { restore(); }
});

test('REST body validator strips aiMetadata and does not reject type (membership decides first)', () => {
	const body = validateUserMessageBody({ message: 'hi', type: 'ai', aiMetadata: { sources: ['x'] } });
	assert.equal(body.aiMetadata, undefined);
	assert.equal(body.type, 'ai');
});

test('Message schema is strict at top level but keeps free-form aiMetadata', () => {
	const doc = new Message({ group: groupId, message: 'a', type: 'ai', injected: true, aiMetadata: { displayName: 'X' } });
	assert.equal(doc.get('injected'), undefined);
	assert.equal(doc.aiMetadata.get('displayName'), 'X');
});

test('socket MESSAGE_SEND never forwards aiMetadata', async () => {
	const handlers = {};
	let received;
	registerChatSocketHandlers({
		io: { to: () => ({ emit() {} }) },
		socket: { id: 's', user: { _id: userId }, on: (event, fn) => { handlers[event] = fn; }, emit() {} },
		groupService: { verifyMemberAccess: async () => ({ role: 'member' }) },
		messageService: { createUserMessage: async (args) => { received = args; return { _id: 'm1', type: 'text', message: 'x' }; } },
		presenceService: {},
		logger: silentLogger,
	});
	await handlers[SOCKET_EVENTS.MESSAGE_SEND]({ groupId, message: 'x', aiMetadata: { sources: [1] } }, () => {});
	assert.ok(received);
	assert.equal('aiMetadata' in received, false);
});

// 0.2 Role escalation
test('addMember rejects owner role (400) at validator and service', async () => {
	assert.throws(() => validateAddMemberInput({ userId, role: 'owner' }), (error) => error.statusCode === 400);
	const service = createGroupService({ logger: silentLogger });
	await assert.rejects(service.addMember({ groupId, actorId: userId, userId, role: 'owner' }), (error) => error.statusCode === 400);
});

test('only a group owner may assign admin', async () => {
	let actorRole = 'admin';
	const restoreFind = stub(GroupMember, 'findOne', async (filter) => (String(filter.user) === userId ? { role: actorRole } : null));
	const restoreCreate = stub(GroupMember, 'create', async (doc) => doc);
	try {
		const service = createGroupService({ logger: silentLogger });
		const target = new mongoose.Types.ObjectId().toString();
		await assert.rejects(service.addMember({ groupId, actorId: userId, userId: target, role: 'admin' }), (error) => error.statusCode === 403);
		actorRole = 'owner';
		const restoreUser = stub((await import('../src/models/User.js')).default, 'findById', () => ({ select: () => ({ lean: async () => ({ name: 'T' }) }) }));
		try {
			const membership = await service.addMember({ groupId, actorId: userId, userId: target, role: 'admin' });
			assert.equal(membership.role, 'admin');
		} finally { restoreUser(); }
	} finally { restoreFind(); restoreCreate(); }
});

// 0.4 Browser-controlled AI settings
test('REST ask body keeps only groupId, question, stream, requestId', () => {
	const body = validateAiAskBody({ groupId, question: 'q', stream: true, requestId: 'r1', options: { model: 'evil' }, assistantName: 'Evil' });
	assert.deepEqual(Object.keys(body).sort(), ['groupId', 'question', 'requestId', 'stream']);
	assert.throws(() => validateAiAskBody({ groupId, question: 'q', requestId: 'x'.repeat(65) }), (error) => error.statusCode === 400);
	assert.throws(() => validateAiAskBody({ groupId, question: 'q', stream: 'yes' }), (error) => error.statusCode === 400);
});

test('socket AI_ASK forwards no client options to the orchestrator', async () => {
	const handlers = {};
	let askArgs;
	registerChatSocketHandlers({
		io: { to: () => ({ emit() {} }) },
		socket: { id: 's', user: { _id: userId }, on: (event, fn) => { handlers[event] = fn; }, emit() {} },
		groupService: { verifyMemberAccess: async () => ({ role: 'member' }) },
		messageService: {},
		presenceService: {},
		aiOrchestratorService: { ask: async (args) => { askArgs = args; } },
		logger: silentLogger,
	});
	await handlers[SOCKET_EVENTS.AI_ASK]({ groupId, question: 'q', options: { model: 'evil' } }, () => {});
	assert.equal(askArgs.options, undefined);
	assert.equal(JSON.stringify(askArgs).includes('evil'), false);
});

test('client options.model never reaches the AI service request', async () => {
	let sentBody;
	let recentLimit;
	const restoreGroup = stub(Group, 'findById', () => ({ select: () => ({ populate: () => ({ lean: async () => ({ name: 'G', aiConfiguration: {} }) }) }) }));
	const restoreFetch = stub(globalThis, 'fetch', async (_url, init) => {
		sentBody = JSON.parse(init.body);
		return { ok: true, json: async () => ({ answer: 'ok' }) };
	});
	try {
		const orchestrator = createAiOrchestrator({
			messages: {
				requireMembership: async () => {},
				getRecentConversation: async ({ limit }) => { recentLimit = limit; return []; },
				createSystemMessage: async (args) => ({ _id: 'm1', ...args }),
			},
			detector: { detectIntent: () => ({}) },
			policyEngine: { authorizeRequest: () => ({ allowed: true }) },
			responsePolicyScanner: { validateResponse: () => ({ violatesPolicy: false }) },
			logger: silentLogger,
		});
		const result = await orchestrator.ask({
			groupId, question: 'q', userId,
			options: { model: 'evil', temperature: 5, assistantName: 'Evil', recentMessagesLimit: 9999 },
		});
		assert.equal(sentBody.options.model, AI_CONFIG.model);
		assert.equal(sentBody.options.temperature, AI_CONFIG.temperature);
		assert.equal(JSON.stringify(sentBody).includes('evil'), false);
		assert.ok(recentLimit <= 50);
		assert.equal(result.aiMetadata.displayName, AI_CONFIG.identity.displayName);
	} finally { restoreGroup(); restoreFetch(); }
});
