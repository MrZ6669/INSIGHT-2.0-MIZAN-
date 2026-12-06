import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast, isRTL } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      className={`fixed bottom-5 z-50 flex flex-col gap-2.5 max-w-[calc(100vw-2rem)] sm:max-w-sm w-full pointer-events-none ${
        isRTL ? 'left-4 sm:left-5' : 'right-4 sm:right-5'
      }`}
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'warning'
            ? AlertTriangle
            : toast.type === 'error'
            ? AlertCircle
            : Info;

        const accent =
          toast.type === 'success'
            ? 'text-[#16A34A] border-[#16A34A]/20'
            : toast.type === 'warning'
            ? 'text-[#F59E0B] border-[#F59E0B]/25'
            : toast.type === 'error'
            ? 'text-[#DC2626] border-[#DC2626]/20'
            : 'text-[#3B82F6] border-[#3B82F6]/20';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-fade-slide-up flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-elevated ${accent}`}
          >
            <Icon className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#0F172A]">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 p-0.5 rounded-md transition-colors"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
