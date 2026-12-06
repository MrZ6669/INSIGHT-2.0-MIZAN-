import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { DocumentPreview } from './DocumentPreview';

/** Any stored document opened in its own card: it fills the screen, the file takes the full height on the
 *  left and its details sit in a side column, so nothing has to be scrolled into view. */
export const DocumentViewer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  url?: string | null;
  fileName: string;
  children?: React.ReactNode; // details column
}> = ({ open, onClose, title, subtitle, url, fileName, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // the page behind does not scroll
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] p-3 sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated animate-fade-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-[#0F172A]">{title}</h3>
            {subtitle && <p className="mt-0.5 truncate text-xs text-[#64748B]">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:flex-row">
          <div className="min-h-[50vh] min-w-0 flex-1 lg:min-h-0">
            <DocumentPreview url={url} fileName={fileName} fill />
          </div>
          {children && (
            <aside className="shrink-0 overflow-y-auto text-xs lg:w-80 xl:w-96">{children}</aside>
          )}
        </div>
      </div>
    </div>
  );
};
