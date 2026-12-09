import { LoaderCircle } from 'lucide-react';

function LoadingSpinner({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[240px] items-center justify-center">
      <div role="status" className="flex items-center gap-3 rounded-lg border border-border bg-surface px-5 py-3.5">
        <LoaderCircle className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
        <span className="text-sm text-secondaryText">{label}</span>
      </div>
    </div>
  );
}

export default LoadingSpinner;
