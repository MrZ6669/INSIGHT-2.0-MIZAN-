import React, { useEffect, useState } from 'react';
import { Download, FileWarning, Loader2 } from 'lucide-react';

/** Shows the ORIGINAL stored file (image, PDF or XML), readable or not. The server streams it from the
 *  gateway; we load it as a blob so the browser's PDF viewer works despite the sandbox CSP header. */
export const DocumentPreview: React.FC<{ url?: string | null; fileName: string; className?: string; fill?: boolean }> = ({
  url,
  fileName,
  className: fixedHeight = 'h-[560px]',
  fill = false, // take the full height of the parent (DocumentViewer)
}) => {
  const className = fill ? 'min-h-0 flex-1' : fixedHeight;
  const [state, setState] = useState<{ src: string; type: string; text?: string } | 'loading' | 'error' | null>(null);

  useEffect(() => {
    if (!url) return;
    let objectUrl = '';
    let cancelled = false;
    setState('loading');
    fetch(url, { credentials: 'same-origin', headers: { 'X-Requested-With': 'insight-ui' } })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const blob = await r.blob();
        const type = blob.type || r.headers.get('content-type') || '';
        if (type.startsWith('text/')) return { src: '', type, text: await blob.text() };
        objectUrl = URL.createObjectURL(blob);
        return { src: objectUrl, type };
      })
      .then((v) => !cancelled && setState(v))
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  const box = `flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 ${fill ? 'h-full' : className}`;
  if (!url || state === 'error')
    return (
      <div className={`${box} flex-col gap-2 text-xs text-[#64748B]`}>
        <FileWarning className="h-6 w-6" />
        <span>Aperçu indisponible pour ce document.</span>
      </div>
    );
  if (state === 'loading' || state === null)
    return (
      <div className={box}>
        <Loader2 className="h-5 w-5 animate-spin text-[#3B82F6]" />
      </div>
    );
  return (
    <div className={fill ? 'flex h-full flex-col gap-2' : 'space-y-2'}>
      {state.type.startsWith('image/') ? (
        <div className={`flex items-center justify-center rounded-xl border border-slate-200 ${className} overflow-auto bg-slate-100 p-2`}>
          <img src={state.src} alt={fileName} className="max-h-full max-w-full object-contain shadow-sm" />
        </div>
      ) : state.text !== undefined ? (
        <pre className={`rounded-xl border border-slate-200 bg-slate-50 ${className} block overflow-auto whitespace-pre-wrap p-3 text-[11px] text-[#0F172A]`} dir="ltr">
          {state.text}
        </pre>
      ) : (
        <iframe src={state.src} title={fileName} className={`w-full rounded-xl border border-slate-200 bg-white ${className}`} />
      )}
      {state.src && (
        <a href={state.src} download={fileName}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#172554] hover:underline">
          <Download className="h-3.5 w-3.5" /> Télécharger l’original
        </a>
      )}
    </div>
  );
};
