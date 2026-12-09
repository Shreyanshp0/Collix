function EmptyIllustration({ kind = 'workspace', className = '' }) {
  const documentLike = kind === 'document' || kind === 'upload';
  const chatLike = kind === 'conversation' || kind === 'assistant';
  const errorLike = kind === 'error';
  return (
    <svg viewBox="0 0 176 112" role="img" aria-label="" aria-hidden="true" className={`mx-auto h-28 w-44 ${className}`} fill="none">
      <path d="M13 94.5h150" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity=".35" />
      <path d="M37 83.5 75 68l43 16v10H37v-10Z" fill="var(--surface-subtle)" stroke="var(--line-strong)" strokeWidth="1.2" />
      {documentLike ? (
        <>
          <path d="M68 21h34l15 15v37H68V21Z" fill="var(--surface-raised)" stroke="var(--line-strong)" strokeWidth="1.4" />
          <path d="M102 21v15h15M78 48h28M78 56h28M78 64h18" stroke="var(--rust)" strokeWidth="1.5" strokeLinecap="round" />
          <path d="m48 69 14-7 8 17-14 6-8-16Z" fill="var(--moss)" opacity=".65" />
        </>
      ) : chatLike ? (
        <>
          <path d="M42 28h62a8 8 0 0 1 8 8v25a8 8 0 0 1-8 8H78L63 80v-11h-21a8 8 0 0 1-8-8V36a8 8 0 0 1 8-8Z" fill="var(--surface-raised)" stroke="var(--line-strong)" strokeWidth="1.4" />
          <path d="M51 43h43M51 51h32" stroke="var(--rust)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="121" cy="66" r="18" fill="var(--surface-subtle)" stroke="var(--line-strong)" strokeWidth="1.2" />
          <path d="M114 66h14M121 59v14" stroke="var(--moss)" strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : errorLike ? (
        <>
          <path d="m88 20 35 62H53l35-62Z" fill="var(--surface-raised)" stroke="var(--line-strong)" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M88 43v17" stroke="var(--error)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="88" cy="68" r="1.8" fill="var(--error)" />
          <path d="M39 78 50 72M137 78l-11-6" stroke="var(--rust)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : kind === 'search' ? (
        <>
          <circle cx="82" cy="47" r="23" fill="var(--surface-raised)" stroke="var(--line-strong)" strokeWidth="1.5" />
          <path d="m99 64 17 17" stroke="var(--rust)" strokeWidth="4" strokeLinecap="round" />
          <path d="M72 47h20M82 37v20" stroke="var(--moss)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M52 39h70v42H52z" fill="var(--surface-raised)" stroke="var(--line-strong)" strokeWidth="1.4" />
          <path d="M63 52h43M63 60h32" stroke="var(--rust)" strokeWidth="1.5" strokeLinecap="round" />
          <path d="m43 38 8-14 8 14M128 50l6-10 6 10" stroke="var(--moss)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      <circle cx="29" cy="39" r="3" fill="var(--rust)" opacity=".65" />
      <circle cx="145" cy="29" r="2.5" fill="var(--moss)" opacity=".75" />
    </svg>
  );
}

export default EmptyIllustration;
