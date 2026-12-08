import Document from '../../models/Document.js';
import queueProvider from './providers/queue.provider.js';
import { DOCUMENT_PROCESSING_STATUS } from '../../constants/documentStatus.js';
import defaultLogger, { assertLogger } from '../../utils/logger.js';
import eventBus from '../eventBus.service.js';
import { getIO } from '../../socket/index.js';
import { SOCKET_EVENTS } from '../../utils/socket.utils.js';
import { AI_CONFIG } from '../../config/ai.config.js';

const AI_SERVICE_URL = AI_CONFIG.serviceUrl;

function broadcastDocumentStatus({ documentId, groupId, status, metadata = {}, error = null }) {
	const io = getIO();
	if (io && groupId) {
		io.to(groupId.toString()).emit(SOCKET_EVENTS.DOCUMENT_UPDATED, {
			id: documentId.toString(),
			documentId: documentId.toString(),
			groupId: groupId.toString(),
			status,
			processingStatus: status,
			metadata,
			error,
		});
	}
}

export function createDocumentProcessor({ queue = queueProvider, logger = defaultLogger } = {}) {
	assertLogger(logger);

	async function processDocument(documentId) {
		if (!documentId) return null;

		const document = await Document.findById(documentId);
		if (!document) {
			logger.warn('Document not found for processing', { documentId });
			return null;
		}

		if (document.processingStatus === DOCUMENT_PROCESSING_STATUS.READY && document.metadata?.vectorized) {
			return document;
		}

		document.processingStatus = DOCUMENT_PROCESSING_STATUS.PROCESSING;
		await document.save();
		broadcastDocumentStatus({
			documentId: document._id,
			groupId: document.group,
			status: DOCUMENT_PROCESSING_STATUS.PROCESSING,
		});

		try {
			const rawContent = document.content || document.buffer;
			const contentBase64 = rawContent ? Buffer.from(rawContent).toString('base64') : null;

			const resp = await fetch(`${AI_SERVICE_URL}/ingest`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-AI-Service-Token': process.env.AI_SERVICE_TOKEN || '',
				},
				body: JSON.stringify({
					documentId: document._id.toString(),
					groupId: document.group.toString(),
					filename: document.originalName || document.name,
					mimeType: document.mimeType || '',
					storageUrl: document.storage?.url || null,
					contentBase64,
				}),
				signal: AbortSignal.timeout(AI_CONFIG.ingestTimeoutMs),
			});

			if (!resp.ok) {
				const detail = await resp.text();
				throw new Error(`AI ingest failed (${resp.status}): ${detail}`);
			}

			const result = await resp.json();

			document.processingStatus = DOCUMENT_PROCESSING_STATUS.READY;
			document.vectorIds = result.vectorIds || [];
			document.metadata = {
				...(document.metadata || {}),
				chunkCount: result.chunkCount || 0,
				vectorized: true,
				vectorizedAt: new Date(),
				indexedAt: new Date(),
				embeddingVersion: result.embeddingVersion || 'v1',
				processingError: null,
			};

			await document.save();

			broadcastDocumentStatus({
				documentId: document._id,
				groupId: document.group,
				status: DOCUMENT_PROCESSING_STATUS.READY,
				metadata: document.metadata,
			});

			eventBus.publish('DOCUMENT_READY', {
				documentId: document._id.toString(),
				groupId: document.group?.toString(),
				uploadedBy: document.uploadedBy?.toString(),
				filename: document.originalName || document.name,
			});

			return document;
		} catch (error) {
			logger.error('Document processing failed', { documentId: document._id.toString(), error: error.message });

			document.processingStatus = DOCUMENT_PROCESSING_STATUS.FAILED;
			document.metadata = {
				...(document.metadata || {}),
				processingError: error.message || 'Knowledge processing failed',
			};
			await document.save();

			broadcastDocumentStatus({
				documentId: document._id,
				groupId: document.group,
				status: DOCUMENT_PROCESSING_STATUS.FAILED,
				metadata: document.metadata,
				error: error.message,
			});

			eventBus.publish('DOCUMENT_FAILED', {
				documentId: document._id.toString(),
				groupId: document.group?.toString(),
				uploadedBy: document.uploadedBy?.toString(),
				filename: document.originalName || document.name,
				error: error.message,
			});

			throw error;
		}
	}

	function enqueueDocument(documentId) {
		if (!documentId) return null;

		return queue.enqueue({
			name: `process-document-${documentId}`,
			run: async () => {
				const updatedDoc = await Document.findByIdAndUpdate(
					documentId,
					{ processingStatus: DOCUMENT_PROCESSING_STATUS.QUEUED },
					{ new: true }
				);
				if (updatedDoc) {
					broadcastDocumentStatus({
						documentId: updatedDoc._id,
						groupId: updatedDoc.group,
						status: DOCUMENT_PROCESSING_STATUS.QUEUED,
					});
				}
				return processDocument(documentId);
			},
		});
	}

	async function recoverPendingDocuments() {
		const pending = await Document.find({
			processingStatus: { $in: [
				DOCUMENT_PROCESSING_STATUS.UPLOADED,
				DOCUMENT_PROCESSING_STATUS.QUEUED,
				DOCUMENT_PROCESSING_STATUS.PROCESSING,
			] },
		}).select('_id').lean();

		for (const document of pending) enqueueDocument(document._id);
		if (pending.length) logger.info('Requeued pending document processing jobs', { count: pending.length });
		return pending.length;
	}

	return { enqueueDocument, processDocument, recoverPendingDocuments };
}

const documentProcessor = createDocumentProcessor();
export default documentProcessor;
