import { FileUp, LoaderCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import EmptyIllustration from '../common/EmptyIllustration.jsx';

function DocumentUpload({ groupId, onUploadDocuments, onAddDocuments }) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (event) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    if (!groupId) {
      toast.error('No active group selected.');
      return;
    }

    setUploading(true);
    try {
      if (onUploadDocuments) {
        await onUploadDocuments(files);
      } else if (onAddDocuments) {
        await onAddDocuments(files);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <section className="rounded-lg border border-dashed border-border bg-surface px-4 py-4 sm:px-5">
      <div className="flex flex-col items-center justify-center text-center sm:flex-row sm:gap-5 sm:text-left">
        <EmptyIllustration kind="upload" className="h-20 w-32 shrink-0 sm:mx-0" />
        <div className="min-w-0 flex-1">
          <p className="section-label text-accent">SHARED DOCUMENTS</p>
          <h2 className="mt-1 font-serif text-lg font-medium text-primaryText">Bring a document into the conversation</h2>
          <p className="mt-1 text-sm leading-5 text-secondaryText">PDF, DOCX, TXT or Markdown · add several files at once.</p>
        </div>
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading || !groupId} className="brutal-button mt-3 shrink-0 sm:mt-0">
          <FileUp className="h-4 w-4" aria-hidden="true" /><span>{uploading ? 'Processing…' : 'Choose files'}</span>
        </button>
        <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,.md" multiple className="hidden" onChange={handleFileChange} />
      </div>

      {uploading && (
        <div className="mt-3 space-y-1">
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-[0.14em] text-secondaryText">
            <span className="flex items-center gap-1.5">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin text-groupBlue" strokeWidth={2} />
              Processing selected files...
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

export default DocumentUpload;
