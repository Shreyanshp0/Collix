import { AlertCircle, ArrowUpDown, Download, ExternalLink, Eye, Filter, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import LoadingSpinner from '../common/LoadingSpinner.jsx';
import EmptyIllustration from '../common/EmptyIllustration.jsx';
import Modal from '../shared/Modal.jsx';
import { formatDocumentSize, formatDocumentType, getDocumentIcon, getDocumentStatusPresentation } from '../../utils/documentStatus.js';

function formatDate(isoString) {
  if (!isoString) return 'Recently';
  const date = new Date(isoString);
  return Number.isNaN(date.getTime()) ? 'Recently' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function DocumentList({ documents = [], loading = false, error = null, uploadProgressMap = {}, onDeleteDocument, onRetry, enableControls = false }) {
  const [deletingId, setDeletingId] = useState(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [previewDocument, setPreviewDocument] = useState(null);

  const visibleDocuments = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return [...documents]
      .filter((doc) => {
        const name = `${doc.originalName || ''} ${doc.name || ''}`.toLowerCase();
        return (!normalizedQuery || name.includes(normalizedQuery)) && (typeFilter === 'all' || formatDocumentType(doc.mimeType, doc.name) === typeFilter);
      })
      .sort((a, b) => {
        const aDate = new Date(a.uploadedAt || 0).getTime();
        const bDate = new Date(b.uploadedAt || 0).getTime();
        return sortOrder === 'newest' ? bDate - aDate : aDate - bDate;
      });
  }, [documents, query, sortOrder, typeFilter]);

  const handleDelete = async (doc) => {
    if (!doc?.id || !onDeleteDocument || !window.confirm(`Are you sure you want to delete "${doc.name}"?`)) return;
    setDeletingId(doc.id);
    try { await onDeleteDocument(doc.id); } finally { setDeletingId(null); }
  };

  const handleDownload = async (doc) => {
    const fileUrl = doc.storage?.url || doc.url;
    if (!fileUrl) return;
    const fileName = doc.originalName || doc.name || 'document';
    try {
      const response = await fetch(fileUrl);
      if (!response.ok) throw new Error('Download failed');
      const blobUrl = window.URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = blobUrl; link.download = fileName; document.body.appendChild(link); link.click(); link.remove(); window.URL.revokeObjectURL(blobUrl);
    } catch {
      const link = document.createElement('a');
      link.href = fileUrl; link.target = '_blank'; link.download = fileName; link.rel = 'noopener noreferrer'; document.body.appendChild(link); link.click(); link.remove();
    }
  };

  if (loading) return <div className="py-8"><LoadingSpinner /></div>;
  if (error) return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-error/30 bg-error/5 p-6 text-center">
      <EmptyIllustration kind="error" className="h-20" />
      <AlertCircle className="h-6 w-6 text-error" aria-hidden="true" />
      <p className="mt-2 text-sm text-error">{error}</p>
      {onRetry && <button type="button" onClick={onRetry} className="quiet-button mt-3 border border-border bg-surface"><RefreshCw className="h-4 w-4" />Try again</button>}
    </div>
  );

  return (
    <>
      {enableControls && (
        <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondaryText" aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search documents" aria-label="Search documents" className="brutal-input pl-9" />
          </label>
          <label className="flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs text-secondaryText">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filter by document type" className="min-w-0 bg-transparent py-1 text-xs text-primaryText outline-none">
              <option value="all">All types</option><option value="PDF">PDF</option><option value="DOCX">DOCX</option><option value="IMAGE">Images</option><option value="SHEET">Spreadsheets</option><option value="ARCHIVE">Archives</option><option value="TXT">Text</option><option value="MARKDOWN">Markdown</option><option value="FILE">Other</option>
            </select>
          </label>
          <label className="flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs text-secondaryText">
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} aria-label="Sort documents" className="min-w-0 bg-transparent py-1 text-xs text-primaryText outline-none"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
          </label>
        </div>
      )}

      {!documents.length ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface px-4 py-7 text-center">
          <EmptyIllustration kind="document" />
          <h3 className="mt-1 font-serif text-lg font-medium text-primaryText">Your shared library is empty</h3>
          <p className="mt-1 max-w-sm text-sm leading-6 text-secondaryText">Upload PDFs, DOCX, TXT or Markdown files to make them available to everyone in this workspace.</p>
        </div>
      ) : visibleDocuments.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg border border-dashed border-border bg-surface px-4 py-6 text-center">
          <EmptyIllustration kind="search" className="h-20" /><p className="text-sm text-secondaryText">No documents match these filters.</p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {visibleDocuments.map((doc) => {
            const uploaderName = doc.uploadedBy?.name || doc.uploadedBy?.username || (typeof doc.uploadedBy === 'string' ? doc.uploadedBy : 'A workspace member');
            const rawStatus = (doc.status || doc.processingStatus || 'uploaded').toLowerCase();
            const progress = uploadProgressMap[doc.tempId || doc.id] || 0;
            const status = getDocumentStatusPresentation(rawStatus, progress);
            const label = formatDocumentType(doc.mimeType, doc.name);
            const fileUrl = doc.storage?.url || doc.url;
            const DocumentIcon = getDocumentIcon(doc);
            const StatusIcon = status.Icon;
            return (
              <article key={doc.id} className="group flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-accent"><DocumentIcon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-primaryText" title={doc.name}>{doc.originalName || doc.name}</p>
                    <p className="mt-1 truncate text-xs text-secondaryText">{formatDocumentSize(doc.size)} · {formatDate(doc.uploadedAt)} · {uploaderName}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-secondaryText">{label}</span>
                      <span className={`inline-flex items-center gap-1 text-[11px] ${status.className}`}><StatusIcon className={`h-3 w-3 ${status.spinning ? 'animate-spin' : ''}`} aria-hidden="true" />{status.label}</span>
                    </div>
                    {rawStatus === 'uploading' && <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle"><div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} /></div>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                  {fileUrl && <>
                    <button type="button" onClick={() => setPreviewDocument(doc)} className="quiet-button h-9 w-9 p-0" aria-label={`Preview ${doc.name || 'document'}`} title="Preview"><Eye className="h-4 w-4" aria-hidden="true" /></button>
                    <button type="button" onClick={() => handleDownload(doc)} className="quiet-button h-9 w-9 p-0" aria-label={`Download ${doc.name || 'document'}`} title="Download"><Download className="h-4 w-4" aria-hidden="true" /></button>
                  </>}
                  {onDeleteDocument && <button type="button" onClick={() => handleDelete(doc)} disabled={deletingId === doc.id} className="quiet-button h-9 w-9 p-0 text-error" aria-label={`Delete ${doc.name || 'document'}`} title="Delete"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewDocument && (
        <Modal isOpen onClose={() => setPreviewDocument(null)} size="xl" sectionLabel="SHARED DOCUMENT" title={previewDocument.originalName || previewDocument.name || 'Document'} subtitle={`${formatDocumentType(previewDocument.mimeType, previewDocument.name)} · ${formatDocumentSize(previewDocument.size)}${previewDocument.uploadedAt ? ` · Added ${formatDate(previewDocument.uploadedAt)}` : ''}`}>
          <div className="mx-auto max-w-5xl">
            {(/\.pdf$/i.test(previewDocument.name || previewDocument.originalName || '') || previewDocument.mimeType === 'application/pdf') && (previewDocument.storage?.url || previewDocument.url) ? (
              <iframe title={`Preview of ${previewDocument.originalName || previewDocument.name || 'document'}`} src={previewDocument.storage?.url || previewDocument.url} className="h-[min(68vh,760px)] w-full rounded-md border border-border bg-white" />
            ) : (
              <div className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center"><EmptyIllustration kind="document" /><h3 className="font-serif text-xl">This file opens in its own viewer</h3><p className="mt-2 max-w-md text-sm leading-6 text-secondaryText">Collix can preview PDFs here. For this file type, open the original in a new tab or download a copy.</p></div>
            )}
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              {(previewDocument.storage?.url || previewDocument.url) && <a href={previewDocument.storage?.url || previewDocument.url} target="_blank" rel="noopener noreferrer" className="quiet-button border border-border bg-surface"><ExternalLink className="h-4 w-4" aria-hidden="true" />Open original</a>}
              <button type="button" onClick={() => handleDownload(previewDocument)} className="brutal-button"><Download className="h-4 w-4" aria-hidden="true" />Download</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

export default DocumentList;
