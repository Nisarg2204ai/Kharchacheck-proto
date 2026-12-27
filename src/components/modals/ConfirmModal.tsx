import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0809]/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-[#fffefa] rounded-[18px] border border-[#e5dac0] p-6 kc-card-reveal"
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            {tone === 'danger' && (
              <span className="w-9 h-9 rounded-xl bg-[#fef2f2] text-[#b91c1c] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-[18px] h-[18px]" />
              </span>
            )}
            <h2 id="confirm-modal-title" className="font-display text-lg font-bold text-[#0c0809]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2e9d2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#4a4044] leading-relaxed mb-6">{description}</p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 kc-btn kc-btn-neutral"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 kc-btn ${
              tone === 'danger' ? 'kc-btn-destructive' : 'kc-btn-accent'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
