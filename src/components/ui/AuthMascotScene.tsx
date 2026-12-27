import React from 'react';

export type MascotMood = 'idle' | 'email' | 'password-hidden' | 'password-peek' | 'happy';

interface Props {
  mood: MascotMood;
}

/**
 * Crisp animated SVG character surrounded by floating rupee coins.
 * Reacts subtly to auth form focus and password visibility.
 */
export const AuthMascotScene: React.FC<Props> = ({ mood }) => {
  const coveringEyes = mood === 'password-hidden';
  const peeking = mood === 'password-peek';
  const happy = mood === 'happy';
  const focusedEmail = mood === 'email';

  const pupilOffsetX = focusedEmail ? 2.5 : peeking ? 1.5 : 0;
  const pupilOffsetY = focusedEmail ? 2 : peeking ? 0.5 : 0;

  return (
    <div className="relative w-full max-w-[360px] aspect-[360/280] mx-auto select-none">
      <svg
        viewBox="0 0 360 280"
        fill="none"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        {/* Ambient lavender & cream backdrop glow */}
        <ellipse cx="180" cy="158" rx="126" ry="88" fill="#EEE7FA" opacity="0.16" />
        <ellipse cx="180" cy="236" rx="92" ry="14" fill="#14072B" opacity="0.34" />

        {/* Subtle sparkle stars */}
        <g className="kc-float-slower">
          <path
            d="M66 64l3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8z"
            fill="#E38933"
            opacity="0.9"
          />
        </g>
        <g className="kc-float-slow">
          <path
            d="M294 58l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5 2.5-6.5z"
            fill="#EEE7FA"
            opacity="0.9"
          />
        </g>
        <circle cx="96" cy="206" r="5" fill="#EEE7FA" opacity="0.55" />
        <circle cx="272" cy="196" r="6" fill="#E38933" opacity="0.6" />

        {/* Floating Rupee Coin — Top Left */}
        <g className="kc-float" style={{ animationDelay: '0s' }}>
          <g transform="translate(46, 108) rotate(-12)">
            <circle cx="24" cy="24" r="23" fill="#E38933" stroke="#0C0809" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="17" fill="#F29F4E" stroke="#C9731E" strokeWidth="1.5" />
            <text
              x="24"
              y="31"
              textAnchor="middle"
              fontSize="21"
              fontWeight="800"
              fill="#0C0809"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              ₹
            </text>
          </g>
        </g>

        {/* Floating Rupee Coin — Top Right */}
        <g className="kc-float-slow" style={{ animationDelay: '-1.4s' }}>
          <g transform="translate(268, 92) rotate(14)">
            <circle cx="20" cy="20" r="19" fill="#EEE7FA" stroke="#0C0809" strokeWidth="2.5" />
            <circle cx="20" cy="20" r="13.5" fill="#FFFFFF" stroke="#BFA8EB" strokeWidth="1.4" />
            <text
              x="20"
              y="26"
              textAnchor="middle"
              fontSize="17"
              fontWeight="800"
              fill="#47228C"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              ₹
            </text>
          </g>
        </g>

        {/* Floating Mini Coin — Bottom Right */}
        <g className="kc-float" style={{ animationDelay: '-2.1s' }}>
          <g transform="translate(284, 180) rotate(-8)">
            <circle cx="15" cy="15" r="14" fill="#E38933" stroke="#0C0809" strokeWidth="2" />
            <text
              x="15"
              y="20"
              textAnchor="middle"
              fontSize="13"
              fontWeight="800"
              fill="#0C0809"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              ₹
            </text>
          </g>
        </g>

        {/* Floating Mini Card Sticker — Bottom Left */}
        <g className="kc-float-slow" style={{ animationDelay: '-0.8s' }}>
          <g transform="translate(32, 184) rotate(-9)">
            <rect width="74" height="34" rx="10" fill="#FFFFFF" stroke="#0C0809" strokeWidth="2" />
            <circle cx="16" cy="17" r="7" fill="#EEE7FA" />
            <path d="M13 17l2 2 4-4" stroke="#47228C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="28" y="11" width="34" height="5" rx="2.5" fill="#47228C" />
            <rect x="28" y="19" width="22" height="4" rx="2" fill="#E38933" />
          </g>
        </g>

        {/* Mascot Character Body (Cream + Lavender Hoodie Buddy) */}
        <g
          style={{
            transform: happy ? 'translateY(-6px)' : 'translateY(0px)',
            transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Ears / Wallet Tabs */}
          <rect x="116" y="76" width="26" height="28" rx="12" transform="rotate(-18 116 76)" fill="#E38933" stroke="#0C0809" strokeWidth="2.5" />
          <rect x="218" y="68" width="26" height="28" rx="12" transform="rotate(18 218 68)" fill="#E38933" stroke="#0C0809" strokeWidth="2.5" />

          {/* Legs */}
          <rect x="148" y="210" width="22" height="24" rx="10" fill="#260F52" stroke="#0C0809" strokeWidth="2.5" />
          <rect x="190" y="210" width="22" height="24" rx="10" fill="#260F52" stroke="#0C0809" strokeWidth="2.5" />

          {/* Rounded Head / Body */}
          <rect x="112" y="82" width="136" height="136" rx="52" fill="#FAF3E1" stroke="#0C0809" strokeWidth="3" />
          {/* Playful top hair tuft / coin slot */}
          <path d="M164 82c4-14 14-18 18-10 4-10 16-8 16 10" fill="#E38933" stroke="#0C0809" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* Lavender Hoodie Bib */}
          <path
            d="M119 168c0 28 24 50 61 50s61-22 61-50v-6H119v6z"
            fill="#EEE7FA"
            stroke="#0C0809"
            strokeWidth="2.5"
          />
          {/* Little Rupee Emblem on Chest */}
          <circle cx="180" cy="190" r="14" fill="#47228C" stroke="#0C0809" strokeWidth="2" />
          <text
            x="180"
            y="195.5"
            textAnchor="middle"
            fontSize="14"
            fontWeight="800"
            fill="#FAF3E1"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            ₹
          </text>

          {/* Rosy Cheeks */}
          <ellipse cx="138" cy="144" rx="10" ry="6" fill="#F6B4A8" opacity="0.7" />
          <ellipse cx="222" cy="144" rx="10" ry="6" fill="#F6B4A8" opacity="0.7" />

          {/* Eyes */}
          {happy ? (
            <>
              <path d="M142 132c3-7 13-7 16 0" stroke="#0C0809" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M202 132c3-7 13-7 16 0" stroke="#0C0809" strokeWidth="3.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              {/* Left Eye */}
              <g>
                <circle cx="152" cy="129" r="11" fill="#FFFFFF" stroke="#0C0809" strokeWidth="2.5" />
                <circle
                  cx={152 + pupilOffsetX}
                  cy={129 + pupilOffsetY}
                  r="5.5"
                  fill="#0C0809"
                  style={{ transition: 'cx 180ms ease, cy 180ms ease' }}
                />
                <circle cx={150 + pupilOffsetX} cy={126.5 + pupilOffsetY} r="2" fill="#FFFFFF" />
              </g>
              {/* Right Eye */}
              <g>
                <circle cx="208" cy="129" r="11" fill="#FFFFFF" stroke="#0C0809" strokeWidth="2.5" />
                <circle
                  cx={208 + pupilOffsetX}
                  cy={129 + pupilOffsetY}
                  r="5.5"
                  fill="#0C0809"
                  style={{ transition: 'cx 180ms ease, cy 180ms ease' }}
                />
                <circle cx={206 + pupilOffsetX} cy={126.5 + pupilOffsetY} r="2" fill="#FFFFFF" />
              </g>
            </>
          )}

          {/* Mouth */}
          {happy ? (
            <path d="M166 146c5 11 23 11 28 0" fill="#E38933" stroke="#0C0809" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          ) : peeking ? (
            <path d="M172 150c4 5 12 5 16 0" stroke="#0C0809" strokeWidth="2.8" strokeLinecap="round" />
          ) : coveringEyes ? (
            <circle cx="180" cy="152" r="4" fill="#0C0809" />
          ) : (
            <path d="M169 148c4.5 6 17.5 6 22 0" stroke="#0C0809" strokeWidth="2.8" strokeLinecap="round" />
          )}

          {/* Left Hand / Paw — smoothly slides up to cover eye when password hidden, peeks slightly when visible */}
          <g
            style={{
              transform: coveringEyes
                ? 'translate(22px, -42px) rotate(-14deg)'
                : peeking
                  ? 'translate(18px, -24px) rotate(-10deg)'
                  : happy
                    ? 'translate(-12px, -24px) rotate(-28deg)'
                    : 'translate(0px, 0px)',
              transformOrigin: '122px 170px',
              transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <ellipse cx="116" cy="166" rx="18" ry="14" fill="#FAF3E1" stroke="#0C0809" strokeWidth="2.8" />
            <path d="M110 162v8M116 160v9M122 162v8" stroke="#47228C" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
          </g>

          {/* Right Hand / Paw */}
          <g
            style={{
              transform: coveringEyes
                ? 'translate(-22px, -42px) rotate(14deg)'
                : peeking
                  ? 'translate(-10px, -40px) rotate(12deg)'
                  : happy
                    ? 'translate(12px, -24px) rotate(28deg)'
                    : 'translate(0px, 0px)',
              transformOrigin: '238px 170px',
              transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <ellipse cx="244" cy="166" rx="18" ry="14" fill="#FAF3E1" stroke="#0C0809" strokeWidth="2.8" />
            <path d="M238 162v8M244 160v9M250 162v8" stroke="#47228C" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
          </g>
        </g>
      </svg>
    </div>
  );
};

export const AuthCelebrationOverlay: React.FC<{ title: string; subtitle: string }> = ({
  title,
  subtitle,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#190b34]/75 backdrop-blur-sm p-4"
    role="status"
    aria-live="polite"
  >
    <div className="relative bg-white rounded-3xl border border-[#e6ddd0] px-8 py-10 text-center max-w-sm w-full kc-pop shadow-2xl overflow-hidden">
      {/* Subtle confetti dots */}
      <span aria-hidden="true" className="kc-confetti-dot bg-[#E38933]" style={{ left: '14%', top: '16%' }} />
      <span aria-hidden="true" className="kc-confetti-dot bg-[#47228C]" style={{ left: '84%', top: '18%', animationDelay: '80ms' }} />
      <span aria-hidden="true" className="kc-confetti-dot bg-[#15803D]" style={{ left: '20%', top: '78%', animationDelay: '120ms' }} />
      <span aria-hidden="true" className="kc-confetti-dot bg-[#E38933]" style={{ left: '82%', top: '76%', animationDelay: '60ms' }} />
      <span aria-hidden="true" className="kc-confetti-dot bg-[#764EC6]" style={{ left: '50%', top: '10%', animationDelay: '100ms' }} />

      <div className="w-16 h-16 rounded-2xl bg-[#EEE7FA] border border-[#D6C7F2] flex items-center justify-center mx-auto mb-4">
        <svg viewBox="0 0 36 36" className="w-9 h-9" fill="none" aria-hidden="true">
          <path
            d="M8 18.5l7 7L28 11"
            stroke="#47228C"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="kc-check-draw"
          />
        </svg>
      </div>
      <h2 className="font-display text-2xl font-extrabold text-[#0c0809]">{title}</h2>
      <p className="text-sm text-[#665b60] mt-1.5">{subtitle}</p>
    </div>
  </div>
);
