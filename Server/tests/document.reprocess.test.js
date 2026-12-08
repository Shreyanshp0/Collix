import test from 'node:test';
import assert from 'node:assert/strict';
import Document from '../src/models/Document.js';
import Group from '../src/models/Group.js';
import GroupMember from '../src/models/GroupMember.js';
import { createDocumentService } from '../src/services/document.service.js';
import { createDocumentProcessor } from '../src/services/rag/documentProcessor.service.js';
import { DOCUMENT_PROCESSING_STATUS } from '../src/constants/documentStatus.js';

test('reprocessDocument re-enqueues a failed document without duplicating it', async () => {
	let savedCount = 0;
	let enqueuedId = null;
	const doc = {
		_id: 'doc-1',
		group: 'group-1',
		uploadedBy: 'user-1',
		name: 'components.md',
		originalName: 'components.md',
		mimeType: 'text/markdown',
		size: 120,
		storage: { url: 'https://ik.imagekit.io/test/components.md' },
		processingStatus: DOCUMENT_PROCESSING_STATUS.FAILED,
		metadata: { processingError: 'Qdrant 400' },
		async save() {
			savedCount += 1;
			return this;
		},
		async populate() {
			return this;
		},
	};

	const origFindDoc = Document.findById;
	const origFindGroup = Group.findById;
	const origFindMember = GroupMember.findOne;
	const origFetch = globalThis.fetch;

	Document.findById = async (id) => (id === 'doc-1' ? doc : null);
	Group.findById = () => ({ lean: async () => ({ _id: 'group-1', isArchived: false }) });
	GroupMember.findOne = () => ({ lean: async () => ({ group: 'group-1', user: 'user-1', status: 'active', role: 'owner' }) });
	globalThis.fetch = async () => ({ ok: true, json: async () => ({ chunkCount: 2, vectorIds: ['v1', 'v2'] }) });

	try {
		const processor = createDocumentProcessor({
			queue: { enqueue: (job) => { enqueuedId = job.name; return job; } },
		});
		// Verify service re-enqueues existing failed doc
		const svc = createDocumentService({ provider: { deleteFile: async () => {} } });
		const origEnqueue = (await import('../src/services/rag/documentProcessor.service.js')).default.enqueueDocument;
		const mod = await import('../src/services/rag/documentProcessor.service.js');
		mod.default.enqueueDocument = (id) => { enqueuedId = id; };
		try {
			const dto = await svc.reprocessDocument({ userId: 'user-1', documentId: 'doc-1' });
			assert.equal(savedCount, 1);
			assert.equal(doc.processingStatus, DOCUMENT_PROCESSING_STATUS.QUEUED);
			assert.equal(doc.metadata.processingError, null);
			assert.equal(enqueuedId, 'doc-1');
			assert.equal(dto.status, DOCUMENT_PROCESSING_STATUS.QUEUED);
		} finally {
			mod.default.enqueueDocument = origEnqueue;
		}

		// Verify processor transitions PROCESSING -> READY only after /ingest succeeds
		await processor.processDocument('doc-1');
		assert.equal(doc.processingStatus, DOCUMENT_PROCESSING_STATUS.READY);
		assert.equal(doc.metadata.vectorized, true);
		assert.deepEqual(doc.vectorIds, ['v1', 'v2']);
	} finally {
		Document.findById = origFindDoc;
		Group.findById = origFindGroup;
		GroupMember.findOne = origFindMember;
		globalThis.fetch = origFetch;
	}
});
