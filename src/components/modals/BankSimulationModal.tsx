import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Info, Loader2, ShieldCheck, X, XCircle } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

type FlowStep = 'intro' | 'consent' | 'pending' | 'success' | 'failure';

export const BankSimulationModal: React.FC<Props> = ({ open, onClose }) => {
  const [step, setStep] = useState<FlowStep>('intro');
  const [consentChecked, setConsentChecked] = useState(false);
  const [outcomeMode, setOutcomeMode] = useState<'success' | 'failure'>('success');

  useEffect(() => {
    if (!open) return;
    setStep('intro');
    setConsentChecked(false);
    setOutcomeMode('success');
  }, [open]);

  useEffect(() => {
    if (step !== 'pending') return;
    const timer = window.setTimeout(() => {
      setStep(outcomeMode);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [step, outcomeMode]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0809]/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bank-sim-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && step !== 'pending') onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-[#fffefa] rounded-[18px] border border-[#e5dac0] p-6 kc-card-reveal"
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        {/* Permanent Mandatory Disclaimer Banner */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#fffbeb] border border-[#fde68a] text-[#9a4d09] text-xs font-bold mb-4">
          <Info className="w-4 h-4 shrink-0" />
          <span>SIMULATED — no real bank is connected</span>
        </div>

        <div className="flex items-start justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-[#47228c]" />
            <h2 id="bank-sim-title" className="font-display text-lg font-bold text-[#0c0809]">
              Bank &amp; UPI Link Preview
            </h2>
          </div>
          {step !== 'pending' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close simulation"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2e9d2] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {step === 'intro' && (
          <div className="space-y-4">
            <p className="text-sm text-[#4a4044] leading-relaxed">
              This interactive preview shows how read-only Account Aggregator / UPI statement linking would flow in a future release. It never requests bank passwords, UPI PINs, or OTPs and never modifies your KharchaCheck data.
            </p>
            <div className="p-3.5 rounded-xl bg-[#f2edf9] border border-[#d9cee9] text-xs text-[#47228c] space-y-1">
              <p className="font-semibold">What stays active right now:</p>
              <p>Manual transactions and CSV statement imports work completely offline without any bank link.</p>
            </div>
            <button
              type="button"
              onClick={() => setStep('consent')}
              className="w-full kc-btn kc-btn-accent"
            >
              Preview Consent Step
            </button>
          </div>
        )}

        {step === 'consent' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-white border border-[#e5dac0]">
              <ShieldCheck className="w-5 h-5 text-[#47228c] shrink-0 mt-0.5" />
              <div className="text-xs text-[#4a4044] space-y-1">
                <p className="font-semibold text-[#0c0809]">Sample Read-Only Consent</p>
                <p>Purpose: Illustrate statement sync UX only.</p>
                <p>Credentials collected: None. No bank account is contacted.</p>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#4a4044]">Simulated outcome</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f2e9d2]">
                <button
                  type="button"
                  onClick={() => setOutcomeMode('success')}
                  className={`min-h-[44px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    outcomeMode === 'success' ? 'bg-[#47228c] text-[#faf3e1] shadow-sm' : 'text-[#4a4044]'
                  }`}
                >
                  Simulate Success
                </button>
                <button
                  type="button"
                  onClick={() => setOutcomeMode('failure')}
                  className={`min-h-[44px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    outcomeMode === 'failure' ? 'bg-[#47228c] text-[#faf3e1] shadow-sm' : 'text-[#4a4044]'
                  }`}
                >
                  Simulate Failure
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer min-h-[44px] py-1">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#47228c]"
              />
              <span className="text-xs text-[#0c0809] leading-relaxed">
                I understand this is a simulation only and no real bank or UPI service will be connected.
              </span>
            </label>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setStep('intro')}
                className="flex-1 kc-btn kc-btn-neutral"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!consentChecked}
                onClick={() => setStep('pending')}
                className="flex-1 kc-btn kc-btn-accent"
              >
                Start Preview
              </button>
            </div>
          </div>
        )}

        {step === 'pending' && (
          <div className="py-8 flex flex-col items-center text-center gap-3">
            <Loader2 className="w-8 h-8 text-[#47228c] animate-spin" />
            <p className="font-display text-base font-bold text-[#0c0809]">Simulating verification...</p>
            <p className="text-xs text-[#665b60]">No network call or bank login is being made.</p>
          </div>
        )}

        {step === 'success' && (
          <div className="space-y-4 text-center py-2">
            <CheckCircle2 className="w-10 h-10 text-[#15803d] mx-auto" />
            <div>
              <p className="font-display text-lg font-bold text-[#0c0809]">Simulation Completed</p>
              <p className="text-sm text-[#4a4044] mt-1">
                No real bank was connected and no transactions were modified. Continue using Manual Entry or CSV Import.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full kc-btn kc-btn-primary"
            >
              Done
            </button>
          </div>
        )}

        {step === 'failure' && (
          <div className="space-y-4 text-center py-2">
            <XCircle className="w-10 h-10 text-[#b91c1c] mx-auto" />
            <div>
              <p className="font-display text-lg font-bold text-[#0c0809]">Simulated Timeout</p>
              <p className="text-sm text-[#4a4044] mt-1">
                This shows how a bank outage would be handled gracefully. Your manual records and CSV imports stay unaffected.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep('consent')}
                className="flex-1 kc-btn kc-btn-neutral"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 kc-btn kc-btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
