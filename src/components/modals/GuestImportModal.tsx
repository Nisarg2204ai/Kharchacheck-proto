import React from 'react';
import { ArrowRightLeft, ShieldCheck } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export const GuestImportModal: React.FC = () => {
  const { pendingGuestImport, confirmGuestImport, dismissGuestImport } = useWorkspace();
  if (!pendingGuestImport) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0809]/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-import-title"
    >
      <div
        className="w-full max-w-md bg-[#fffefa] rounded-[18px] border border-[#e5dac0] p-6 kc-card-reveal"
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        <div className="flex items-center gap-2.5 mb-3">
          <span className="w-9 h-9 rounded-xl bg-[#f2edf9] text-[#47228c] flex items-center justify-center shrink-0">
            <ArrowRightLeft className="w-[18px] h-[18px]" />
          </span>
          <h2 id="guest-import-title" className="font-display text-lg font-bold text-[#0c0809]">
            Copy Guest data to your account?
          </h2>
        </div>
        <p className="text-sm text-[#4a4044] leading-relaxed mb-4">
          We found records saved in your local Guest workspace. Would you like to copy them into your signed-in cloud account?
        </p>
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#f2edf9] border border-[#d9cee9] text-[#47228c] text-xs mb-6">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Existing cloud records are never overwritten. Duplicate transactions and matching subscriptions are skipped automatically.
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={dismissGuestImport}
            className="flex-1 kc-btn kc-btn-neutral"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={() => void confirmGuestImport()}
            className="flex-1 kc-btn kc-btn-accent"
          >
            Copy safely
          </button>
        </div>
      </div>
    </div>
  );
};
