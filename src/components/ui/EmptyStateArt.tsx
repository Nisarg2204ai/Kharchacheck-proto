import React from 'react';

type ArtVariant = 'wallet' | 'receipt' | 'calendar' | 'chart' | 'notes';

export const EmptyStateArt: React.FC<{
  variant: ArtVariant;
  className?: string;
}> = ({ variant, className = 'w-28 h-24' }) => {
  return (
    <svg
      viewBox="0 0 140 112"
      fill="none"
      className={`mx-auto ${className}`}
      aria-hidden="true"
    >
      {/* Soft lavender halo */}
      <ellipse cx="70" cy="60" rx="52" ry="38" fill="#EEE7FA" />
      <circle cx="24" cy="30" r="5" fill="#E38933" opacity="0.7" />
      <circle cx="118" cy="26" r="4" fill="#47228C" opacity="0.3" />
      <path d="M114 78l3 3-3 3-3-3 3-3z" fill="#E38933" opacity="0.8" />
      <path d="M22 76l2.5 2.5-2.5 2.5-2.5-2.5 2.5-2.5z" fill="#47228C" opacity="0.35" />

      {variant === 'wallet' && (
        <>
          <rect x="34" y="38" width="72" height="46" rx="14" fill="#FFFFFF" stroke="#47228C" strokeWidth="2.5" />
          <path d="M34 52c0-7.732 6.268-14 14-14h44c7.732 0 14 6.268 14 14v2H34v-2z" fill="#47228C" />
          <rect x="78" y="54" width="28" height="16" rx="6" fill="#EEE7FA" stroke="#47228C" strokeWidth="2" />
          <circle cx="88" cy="62" r="3.2" fill="#E38933" />
          <g className="kc-float-slow">
            <circle cx="58" cy="26" r="12" fill="#E38933" stroke="#0C0809" strokeWidth="2" />
            <text x="58" y="30.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0C0809" fontFamily="Plus Jakarta Sans, sans-serif">₹</text>
          </g>
        </>
      )}

      {variant === 'receipt' && (
        <>
          <path
            d="M44 22h52a6 6 0 016 6v62l-9-6-9 6-9-6-9 6-9-6-9 6V28a6 6 0 016-6z"
            fill="#FFFFFF"
            stroke="#47228C"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="55" y="38" width="30" height="5" rx="2.5" fill="#47228C" opacity="0.85" />
          <rect x="55" y="50" width="22" height="4" rx="2" fill="#CFC0EC" />
          <rect x="55" y="60" width="30" height="4" rx="2" fill="#CFC0EC" />
          <circle cx="98" cy="30" r="10" fill="#E38933" stroke="#0C0809" strokeWidth="2" />
          <text x="98" y="34" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0C0809" fontFamily="Plus Jakarta Sans, sans-serif">₹</text>
        </>
      )}

      {variant === 'calendar' && (
        <>
          <rect x="34" y="30" width="72" height="56" rx="14" fill="#FFFFFF" stroke="#47228C" strokeWidth="2.5" />
          <path d="M34 44c0-7.732 6.268-14 14-14h44c7.732 0 14 6.268 14 14v4H34v-4z" fill="#47228C" />
          <rect x="50" y="22" width="6" height="14" rx="3" fill="#E38933" stroke="#0C0809" strokeWidth="1.8" />
          <rect x="84" y="22" width="6" height="14" rx="3" fill="#E38933" stroke="#0C0809" strokeWidth="1.8" />
          <rect x="47" y="58" width="10" height="8" rx="3" fill="#EEE7FA" />
          <rect x="65" y="58" width="10" height="8" rx="3" fill="#E38933" />
          <rect x="83" y="58" width="10" height="8" rx="3" fill="#EEE7FA" />
          <rect x="47" y="71" width="10" height="8" rx="3" fill="#EEE7FA" />
          <rect x="65" y="71" width="10" height="8" rx="3" fill="#EEE7FA" />
        </>
      )}

      {variant === 'chart' && (
        <>
          <rect x="34" y="26" width="72" height="60" rx="14" fill="#FFFFFF" stroke="#47228C" strokeWidth="2.5" />
          <rect x="48" y="56" width="10" height="18" rx="4" fill="#CFC0EC" />
          <rect x="65" y="42" width="10" height="32" rx="4" fill="#47228C" />
          <rect x="82" y="50" width="10" height="24" rx="4" fill="#E38933" />
          <path d="M46 46l16-12 13 8 17-12" stroke="#47228C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="92" cy="30" r="3.5" fill="#E38933" stroke="#0C0809" strokeWidth="1.5" />
        </>
      )}

      {variant === 'notes' && (
        <>
          <rect x="38" y="24" width="64" height="66" rx="12" fill="#FFFFFF" stroke="#47228C" strokeWidth="2.5" />
          <rect x="52" y="40" width="36" height="5" rx="2.5" fill="#47228C" />
          <rect x="52" y="52" width="28" height="4" rx="2" fill="#CFC0EC" />
          <rect x="52" y="62" width="34" height="4" rx="2" fill="#CFC0EC" />
          <circle cx="98" cy="74" r="12" fill="#EEE7FA" stroke="#47228C" strokeWidth="2" />
          <path d="M93 74l3.5 3.5L103 70" stroke="#47228C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
};
