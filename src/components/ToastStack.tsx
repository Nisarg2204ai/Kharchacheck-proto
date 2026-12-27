import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useWorkspace();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto z-50 flex flex-col gap-2.5 sm:w-[376px] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
              ? AlertCircle
              : Info;
        const toneClasses =
          toast.tone === 'success'
            ? 'bg-[#0c0809] text-[#faf3e1] border border-[#3a2857]'
            : toast.tone === 'error'
              ? 'bg-[#b91c1c] text-white border border-[#991b1b]'
              : 'bg-[#47228c] text-[#faf3e1] border border-[#34176b]';

        const iconColor =
          toast.tone === 'success'
            ? 'text-[#e38933]'
            : toast.tone === 'error'
              ? 'text-white'
              : 'text-[#eee7fa]';

        return (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-center gap-3 pl-4 pr-2 py-2.5 rounded-2xl text-sm kc-toast-enter ${toneClasses}`}
            style={{ boxShadow: 'var(--shadow-toast)' }}
          >
            <Icon className={`w-[18px] h-[18px] shrink-0 ${iconColor}`} />
            <span className="flex-1 leading-snug text-[13px] font-medium">{toast.text}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  dismissToast(toast.id);
                }}
                className="min-h-[36px] px-3 rounded-xl bg-[#e38933] text-[#0c0809] text-xs font-bold hover:bg-[#d47a24] shrink-0 cursor-pointer transition-colors"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss message"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl opacity-80 hover:opacity-100 hover:bg-white/10 shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
