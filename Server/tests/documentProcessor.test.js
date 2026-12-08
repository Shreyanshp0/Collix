import test from 'node:test';
import assert from 'node:assert/strict';
import Document from '../src/models/Document.js';
import { createDocumentProcessor } from '../src/services/rag/documentProcessor.service.js';

const silentLogger = { info() {}, warn() {}, error() {} };

test('document processor ingests stored files and persists ready status', async () => {
	const originalFindById = Document.findById;
	const originalFetch = globalThis.fetch;
	const updates = [];
	const document = {
		_id: 'document-123',
		group: 'group-456',
		uploadedBy: 'user-789',
		originalName: 'notes.txt',
		name: 'notes.txt',
		mimeType: 'text/plain',
		storage: { url: 'https://files.example/notes.txt' },
		metadata: {},
		async save() { updates.push({ status: this.processingStatus, metadata: structuredClone(this.metadata) }); },
	};
	Document.findById = async () => document;
	globalThis.fetch = async (url, options) => {
		assert.match(url, /\/ingest$/);
		assert.ok(options.signal instanceof AbortSignal);
		const payload = JSON.parse(options.body);
		assert.equal(payload.documentId, 'document-123');
		assert.equal(payload.groupId, 'group-456');
		assert.equal(payload.storageUrl, 'https://files.example/notes.txt');
		return new Response(JSON.stringify({ vectorIds: ['vec-1'], chunkCount: 1 }), { status: 200 });
	};

	try {
		const processor = createDocumentProcessor({ queue: { enqueue() {} }, logger: silentLogger });
		await processor.processDocument('document-123');
		assert.equal(document.processingStatus, 'ready');
		assert.deepEqual(document.vectorIds, ['vec-1']);
		assert.equal(document.metadata.chunkCount, 1);
		assert.deepEqual(updates.map((entry) => entry.status), ['processing', 'ready']);
	} finally {
		Document.findById = originalFindById;
		globalThis.fetch = originalFetch;
	}
});

test('document processor requeues jobs left active when Node restarts', async () => {
	const originalFind = Document.find;
	const recovered = [];
	Document.find = () => ({
		select() {
			return { lean: async () => [{ _id: 'doc-a' }, { _id: 'doc-b' }] };
		},
	});

	try {
		const processor = createDocumentProcessor({
			queue: { enqueue(job) { recovered.push(job); } },
			logger: silentLogger,
		});
		assert.equal(await processor.recoverPendingDocuments(), 2);
		assert.deepEqual(recovered.map((job) => job.name), [
			'process-document-doc-a',
			'process-document-doc-b',
		]);
	} finally {
		Document.find = originalFind;
	}
});
